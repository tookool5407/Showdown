// main.js -- boot sequence: mount content.zip into the in-memory fs (lazily
// via its central directory when the host supports Range requests, else in
// full), prefetch the boot-critical prefixes, chdir, then instantiate and
// run ikemen.wasm with the quick-VS command line chosen in menu.js.
//
// The engine exits when a quick-VS match ends (os.Exit after game()), so the
// page cannot boot it twice. Rematches reload the page and auto-start from
// sessionStorage (see menu.js).
"use strict";

window.__ikemenBootLog = [];

(function () {
	var overlay = document.getElementById("overlay");
	var bar = document.getElementById("progress-bar");
	var status = document.getElementById("status");
	var errorBox = document.getElementById("error");
	var errorBack = document.getElementById("error-back");
	var menu = document.getElementById("kyle-menu");
	var booted = false;
	var bootOpts = null;

	function setStatus(text) { status.textContent = text; }
	function setProgress(frac) { bar.style.width = Math.round(Math.max(0, Math.min(1, frac)) * 100) + "%"; }
	function showError(text) {
		overlay.classList.remove("hidden");
		errorBox.style.display = "block";
		errorBox.textContent = text;
		if (errorBack) errorBack.style.display = "inline-flex";
		setStatus("Failed to start");
		document.body.classList.remove("in-fight");
	}

	if (errorBack) {
		errorBack.addEventListener("click", function () {
			try { sessionStorage.removeItem("kyle_rematch"); } catch (e) { /* ignore */ }
			location.reload();
		});
	}

	function fmtMB(n) { return (n / (1024 * 1024)).toFixed(1) + " MB"; }

	async function boot(args, opts) {
		bootOpts = opts || {};
		if (menu) menu.classList.add("hidden");
		overlay.classList.remove("hidden");
		errorBox.style.display = "none";
		if (errorBack) errorBack.style.display = "none";
		setProgress(0);
		setStatus("Starting…");
		document.body.classList.add("in-fight");
		window.__kyleInFight = true;

		const dlProgress = (loaded, total) => {
			if (total > 0) {
				setProgress(loaded / total);
				setStatus("Downloading content… " + fmtMB(loaded) + " / " + fmtMB(total));
			} else {
				setStatus("Downloading content… " + fmtMB(loaded));
			}
		};
		// Lazy mode (default): mount only content.zip's central directory and
		// stream file bodies on demand, so chars/stages/sound download when
		// first played. ?eager=1 forces the old full download (debug/escape
		// hatch); hosts without HTTP Range support fall back to it anyway.
		let mode = "eager";
		if (new URLSearchParams(location.search).get("eager") === "1") {
			setStatus("Downloading content…");
			await mountZip("content.zip", "/ikemen", dlProgress);
			console.log("fs: eager mode forced (?eager=1)");
		} else {
			setStatus("Fetching content index…");
			const res = await mountZipIndex("content.zip", "/ikemen", { onProgress: dlProgress });
			if (res.lazy) {
				mode = "lazy";
				console.log("fs: lazy index mounted, " + res.files + " files");
				setStatus("Downloading core data…");
				await prefetchLazy("/ikemen", ["data/", "font/", "external/", "video/"], (done, total) => {
					if (total > 0) {
						setProgress(done / total);
						setStatus("Downloading core data… " + fmtMB(done) + " / " + fmtMB(total));
					}
				});
				const st = globalThis.__fsLazyStats;
				console.log("fs: boot prefetch done, " + st.hydrated + "/" + st.files + " files hydrated (" + fmtMB(st.hydratedBytes) + " of " + fmtMB(st.bytes) + ")");
			} else {
				console.log("fs: host lacks Range support, downloaded full bundle");
			}
		}
		setProgress(1);

		// User-supplied game overlay (loader.js): mounts a zip stored in
		// IndexedDB over /ikemen. Catches its own errors; never blocks boot.
		if (window.__ikemenLoader) {
			await window.__ikemenLoader.applyStoredOverlay(setStatus, setProgress);
		}

		globalThis.process.chdir("/ikemen");

		setStatus("Loading engine… (" + (mode === "lazy" ? "streaming content on demand" : "full bundle downloaded") + ")");
		const go = new Go();
		go.argv = ["ikemen"].concat(args || []);
		let result;
		try {
			result = await WebAssembly.instantiateStreaming(fetch("ikemen.wasm"), go.importObject);
		} catch (e) {
			// Fallback for servers without application/wasm MIME.
			const resp = await fetch("ikemen.wasm");
			if (!resp.ok) throw new Error("ikemen.wasm: HTTP " + resp.status);
			result = await WebAssembly.instantiate(await resp.arrayBuffer(), go.importObject);
		}

		overlay.classList.add("hidden");
		showControlsHint();
		let exitCode = 0;
		go.exit = (code) => { exitCode = code; };
		try {
			await go.run(result.instance); // resolves on normal exit, throws on panic/trap
		} catch (e) {
			if (exitCode === 0) {
				// A normal engine exit can still surface as a rejected run
				// promise on some browsers. Treat it as a finished match.
				console.log("engine run ended:", e && e.message ? e.message : e);
			} else {
				throw e;
			}
		}
		const msg = "Engine exited with code " + exitCode;
		window.__ikemenBootLog.push(msg);
		window.__kyleInFight = false;
		document.body.classList.remove("in-fight");
		if (exitCode !== 0) {
			showError(msg + "\n\nLast output:\n" + window.__ikemenBootLog.slice(-20).join("\n"));
		} else if (typeof window.__kyleOnEngineExit === "function") {
			window.__kyleOnEngineExit(exitCode, bootOpts);
		} else {
			setStatus(msg);
		}
	}

	// Called by menu.js / lobby.js once the player has made a choice.
	// args: quick-VS command line flags, e.g. ["-p1","ricardo","-p2","kyle",...].
	window.__kyleBoot = function (args, opts) {
		if (booted) return;
		booted = true;
		// Keep a debug handle for tests and for the loader UI.
		window.__kyleBootData = { args: args || [], opts: opts || {} };
		boot(args || [], opts || {}).catch((err) => {
			const detail = (err && err.stack) ? err.stack : String(err);
			window.__ikemenBootLog.push("BOOT-ERROR: " + detail);
			console.error(err);
			showError(detail + "\n\nLast output:\n" + window.__ikemenBootLog.slice(-20).join("\n"));
		});
	};

	// Autoplay policy: resume WebAudio on the first user gesture. The Go side
	// (audio_js.go) registers window.__ikemenResumeAudio once audio is up.
	const resumeAudio = () => { if (window.__ikemenResumeAudio) window.__ikemenResumeAudio(); };
	window.addEventListener("pointerdown", resumeAudio);
	window.addEventListener("keydown", resumeAudio);

	// Build stamp (written by build at package time): shown in the footer.
	fetch("version.txt").then((r) => (r.ok ? r.text() : null)).then((t) => {
		if (!t) return;
		window.__ikemenBuild = t.trim();
		const credit = document.getElementById("credit");
		if (credit) credit.append(" · build " + window.__ikemenBuild);
	}).catch(() => { /* stamp is optional (absent on bare static hosts) */ });
})();

// Transient controls hint shown once the engine takes over; any keypress or
// 10 seconds dismisses it. Suppressed on touch devices (they get the overlay
// gamepad instead).
function showControlsHint() {
	if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) return;
	const el = document.createElement("div");
	el.textContent = "Enter = confirm/start · Arrows = move · Z X C / A S D = attack · Esc = back · F8 = load game";
	el.style.cssText = "position:fixed;left:50%;bottom:2.2rem;transform:translateX(-50%);" +
		"background:rgba(10,10,14,.85);color:#ddd;padding:.55em 1.1em;border-radius:2em;" +
		"font:14px/1.4 system-ui,sans-serif;z-index:40;pointer-events:none;transition:opacity .6s;white-space:nowrap";
	document.body.appendChild(el);
	const bye = () => {
		el.style.opacity = "0";
		setTimeout(() => el.remove(), 700);
		window.removeEventListener("keydown", bye);
	};
	window.addEventListener("keydown", bye);
	setTimeout(bye, 10000);
}
