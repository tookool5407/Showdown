// menu.js -- touch-first setup menu, lobby screens and end-of-match screen.
// It builds all UI in #kyle-menu so index.html stays small. The menu picks
// the fighters, CPU level, stage and lobby role, then asks main.js to boot
// the engine in quick-VS mode with command-line flags.
"use strict";

(function () {
	var FIGHTERS = [
		{ id: "ricardo", name: "Ricardo", tag: "Team captain" },
		{ id: "kyle", name: "Kyle", tag: "2 AM. My house." },
		{ id: "jake", name: "Jake", tag: "Fast feet, faster mouth" },
		{ id: "brandon", name: "Brandon", tag: "The green Impala" },
		{ id: "hunter", name: "Hunter", tag: "Popcorn is ready" },
	];
	var STAGES = [
		{ id: "livingroom", name: "Kyle's Living Room" },
		{ id: "driveway", name: "The Driveway" },
		{ id: "lot", name: "Dollar Lot" },
	];
	var DIFFS = [
		{ id: "easy", name: "Easy", level: 2 },
		{ id: "normal", name: "Normal", level: 4 },
		{ id: "hard", name: "Hard", level: 6 },
		{ id: "insane", name: "Insane", level: 8 },
	];

	var sel = {
		p1: "ricardo",
		p2: "kyle",
		diff: 4,
		stage: "livingroom",
		lobbyChar: "ricardo",
		lobbyStage: "livingroom",
		joinChar: "kyle",
	};
	var lastBoot = null;
	var root = document.getElementById("kyle-menu");
	var resultEl = document.getElementById("kyle-result");

	function fighter(id) {
		for (var i = 0; i < FIGHTERS.length; i++) if (FIGHTERS[i].id === id) return FIGHTERS[i];
		return FIGHTERS[0];
	}
	function stage(id) {
		for (var i = 0; i < STAGES.length; i++) if (STAGES[i].id === id) return STAGES[i];
		return STAGES[0];
	}
	function diff(level) {
		for (var i = 0; i < DIFFS.length; i++) if (DIFFS[i].level === level) return DIFFS[i];
		return DIFFS[1];
	}
	function esc(s) {
		return String(s).replace(/[&<>"']/g, function (c) {
			return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
		});
	}

	function cardsHtml(which, selected) {
		return FIGHTERS.map(function (f) {
			return '<button type="button" class="km-card' + (f.id === selected ? " selected" : "") +
				'" data-set="' + which + '" data-char="' + f.id + '" aria-label="' + esc(f.name) + '">' +
				'<img src="menu/faces/' + f.id + '.png" alt="">' +
				'<span>' + esc(f.name) + '</span></button>';
		}).join("");
	}
	function stagesHtml(which, selected) {
		return STAGES.map(function (s) {
			return '<button type="button" class="km-stage' + (s.id === selected ? " selected" : "") +
				'" data-set="' + which + '" data-stage="' + s.id + '">' +
				'<img src="menu/stages/' + s.id + '.jpg" alt="">' +
				'<span>' + esc(s.name) + '</span></button>';
		}).join("");
	}
	function diffHtml() {
		return DIFFS.map(function (d) {
			return '<button type="button" class="km-chip' + (d.level === sel.diff ? " selected" : "") +
				'" data-diff="' + d.level + '">' + esc(d.name) + "</button>";
		}).join("");
	}

	function render() {
		root.innerHTML = [
			// ---- main ----
			'<section class="km-screen km-main" data-screen="main">',
			'<div class="km-logo"><div class="km-title">THE KYLE JOB</div><div class="km-subtitle">2AM SHOWDOWN</div></div>',
			'<div class="km-menu-buttons">',
			'<button type="button" class="km-btn primary" data-go="cpu">FIGHT CPU</button>',
			'<button type="button" class="km-btn" data-go="lobby">PLAY WITH A FRIEND</button>',
			'<button type="button" class="km-btn ghost" data-go="help">HOW TO PLAY</button>',
			"</div>",
			'<div class="km-foot">Pick your fighter, your rival and the stage.</div>',
			"</section>",

			// ---- CPU setup ----
			'<section class="km-screen" data-screen="cpu">',
			'<div class="km-top"><button type="button" class="km-back" data-go="main">&lsaquo; BACK</button><h2>FIGHT CPU</h2></div>',
			'<div class="km-scroll"><div class="km-grid">',
			'<div class="km-section"><h3>Your fighter</h3><div class="km-cards" id="cpu-p1">' + cardsHtml("p1", sel.p1) + "</div></div>",
			'<div class="km-section"><h3>CPU fighter</h3><div class="km-cards" id="cpu-p2">' + cardsHtml("p2", sel.p2) + "</div></div>",
			'<div class="km-section"><h3>CPU difficulty</h3><div class="km-chips" id="cpu-diff">' + diffHtml() + "</div></div>",
			'<div class="km-section"><h3>Stage</h3><div class="km-stages" id="cpu-stage">' + stagesHtml("stage", sel.stage) + "</div></div>",
			"</div></div>",
			'<div class="km-startbar"><div class="km-summary" id="cpu-summary"></div>',
			'<button type="button" class="km-btn primary wide" data-start="cpu">START FIGHT</button></div>',
			"</section>",

			// ---- lobby menu ----
			'<section class="km-screen" data-screen="lobby">',
			'<div class="km-top"><button type="button" class="km-back" data-go="main">&lsaquo; BACK</button><h2>PLAY WITH A FRIEND</h2></div>',
			'<div class="km-scroll"><div class="km-lobby-grid">',
			'<div class="km-panel"><h3>CREATE A LOBBY</h3>',
			'<p class="km-note">You host the fight. Your friend joins with the code and picks their own fighter.</p>',
			'<div class="km-inline"><label>Your fighter</label><div class="km-cards" id="host-char">' + cardsHtml("lobbyChar", sel.lobbyChar) + "</div></div>",
			'<div class="km-inline"><label>Stage</label><div class="km-stages" id="host-stage">' + stagesHtml("lobbyStage", sel.lobbyStage) + "</div></div>",
			'<button type="button" class="km-btn primary" data-start="host">CREATE LOBBY</button>',
			'<div class="km-error" id="host-error"></div></div>',
			'<div class="km-panel"><h3>JOIN A LOBBY</h3>',
			'<p class="km-note">Enter the 6-character code from your friend.</p>',
			'<div class="km-inline"><label>Lobby code</label><input class="km-code-input" id="join-code" inputmode="text" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="6" placeholder="ABC123"></div>',
			'<div class="km-inline"><label>Your fighter</label><div class="km-cards" id="join-char">' + cardsHtml("joinChar", sel.joinChar) + "</div></div>",
			'<button type="button" class="km-btn primary" data-start="join">JOIN LOBBY</button>',
			'<div class="km-error" id="join-error"></div></div>',
			"</div></div>",
			"</section>",

			// ---- host waiting ----
			'<section class="km-screen km-wait" data-screen="host-wait">',
			'<div class="km-top"><button type="button" class="km-back" data-cancel="host">&lsaquo; CANCEL</button><h2>LOBBY</h2></div>',
			'<div class="km-wait-text">Share this code with your friend</div>',
			'<div class="km-code" id="host-code">------</div>',
			'<div class="km-spinner" aria-label="Waiting"></div>',
			'<div class="km-wait-text" id="host-status">Waiting for your friend to join...</div>',
			'<div class="km-note" id="host-info"></div>',
			'<button type="button" class="km-btn ghost small" data-cancel="host">CANCEL LOBBY</button>',
			"</section>",

			// ---- join waiting ----
			'<section class="km-screen km-wait" data-screen="join-wait">',
			'<div class="km-top"><button type="button" class="km-back" data-cancel="join">&lsaquo; CANCEL</button><h2>JOINING</h2></div>',
			'<div class="km-spinner" aria-label="Connecting"></div>',
			'<div class="km-wait-text" id="join-status">Connecting...</div>',
			'<div class="km-error" id="join-wait-error"></div>',
			'<button type="button" class="km-btn ghost small" data-cancel="join">CANCEL</button>',
			"</section>",

			// ---- help ----
			'<section class="km-screen" data-screen="help">',
			'<div class="km-top"><button type="button" class="km-back" data-go="main">&lsaquo; BACK</button><h2>HOW TO PLAY</h2></div>',
			'<div class="km-scroll"><div class="km-help-cols">',
			'<div class="km-panel"><h3>TOUCH CONTROLS</h3><ul class="km-help-list">',
			"<li><b>Left pad</b>: move, jump, crouch and block.</li>",
			"<li><b>SUPER</b> (red): super move. It needs a full power bar.</li>",
			"<li><b>HEAVY / LIGHT</b>: strong and light punch.</li>",
			"<li><b>BLOCK</b>: hold to block. It holds back for you.</li>",
			"<li><b>KICK</b>: kick. Double-tap forward to dash.</li>",
			"<li><b>START</b>: confirm in menus. <b>ESC</b>: back or pause.</li>",
			"<li>Tap the <b>gamepad</b> icon to hide or show the pad.</li>",
			"</ul></div>",
			'<div class="km-panel"><h3>KEYBOARD</h3><ul class="km-help-list">',
			"<li><b>Arrows</b>: move. <b>Z X C</b>: punches. <b>A S D</b>: kicks.</li>",
			"<li><b>Enter</b>: confirm. <b>Esc</b>: back.</li>",
			"<li><b>F8</b>: load a custom game zip (desktop).</li>",
			"</ul><p class=\"km-note\">Tip: turn your phone sideways. The game runs best in landscape.</p></div>",
			"</div></div>",
			"</section>",
		].join("");

		wire();
		updateSummary();
	}

	function setCards(which, value) {
		sel[which] = value;
		var container = document.querySelectorAll('[data-set="' + which + '"]');
		for (var i = 0; i < container.length; i++) {
			var el = container[i];
			var on = el.getAttribute("data-char") === value || el.getAttribute("data-stage") === value;
			el.classList.toggle("selected", on);
		}
		updateSummary();
	}

	function setDiff(level) {
		sel.diff = level;
		var chips = document.querySelectorAll("[data-diff]");
		for (var i = 0; i < chips.length; i++) {
			chips[i].classList.toggle("selected", Number(chips[i].getAttribute("data-diff")) === level);
		}
		updateSummary();
	}

	function updateSummary() {
		var el = document.getElementById("cpu-summary");
		if (!el) return;
		el.innerHTML = "<b>" + esc(fighter(sel.p1).name) + "</b> vs <b>" + esc(fighter(sel.p2).name) +
			"</b><br>" + esc(diff(sel.diff).name) + " CPU &middot; " + esc(stage(sel.stage).name);
		var info = document.getElementById("host-info");
		if (info) info.textContent = fighter(sel.lobbyChar).name + " · " + stage(sel.lobbyStage).name;
	}

	function showScreen(name) {
		var screens = root.querySelectorAll("[data-screen]");
		for (var i = 0; i < screens.length; i++) {
			screens[i].classList.toggle("active", screens[i].getAttribute("data-screen") === name);
		}
		var focus = root.querySelector('.km-screen[data-screen="' + name + '"] .km-code-input');
		if (focus && !("ontouchstart" in window)) setTimeout(function () { focus.focus(); }, 80);
	}

	function showError(id, msg) {
		var el = document.getElementById(id);
		if (!el) return;
		el.textContent = msg || "";
		el.classList.toggle("show", !!msg);
	}

	function wire() {
		root.addEventListener("click", function (e) {
			var t = e.target.closest("button, [data-go], [data-cancel]");
			if (!t) return;
			var go = t.getAttribute("data-go");
			var cancel = t.getAttribute("data-cancel");
			var start = t.getAttribute("data-start");
			if (go) {
				if (go === "main" || go === "help" || go === "cpu" || go === "lobby") {
					window.KyleLobby && window.KyleLobby.cancel();
					showError("host-error", "");
					showError("join-error", "");
					showError("join-wait-error", "");
				}
				showScreen(go);
				return;
			}
			if (cancel) {
				window.KyleLobby && window.KyleLobby.cancel();
				showScreen("lobby");
				return;
			}
			if (start === "cpu") {
				startCpu();
				return;
			}
			if (start === "host") {
				startHost();
				return;
			}
			if (start === "join") {
				startJoin();
				return;
			}
		});

		root.addEventListener("click", function (e) {
			var card = e.target.closest("[data-set]");
			if (card) {
				var which = card.getAttribute("data-set");
				var char = card.getAttribute("data-char");
				var stageId = card.getAttribute("data-stage");
				if (char) setCards(which, char);
				if (stageId) setCards(which, stageId);
				return;
			}
			var chip = e.target.closest("[data-diff]");
			if (chip) setDiff(Number(chip.getAttribute("data-diff")));
		});

		var input = document.getElementById("join-code");
		if (input) {
			input.addEventListener("input", function () {
				var clean = window.KyleLobby ? window.KyleLobby.cleanCode(input.value) : input.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
				if (input.value !== clean) input.value = clean;
			});
			input.addEventListener("keydown", function (e) {
				if (e.key === "Enter") {
					e.preventDefault();
					startJoin();
				}
			});
		}
	}

	function startCpu() {
		var args = [
			"-p1", sel.p1,
			"-p2", sel.p2,
			"-p2.ai", String(sel.diff),
			"-ailevel", String(sel.diff),
			"-s", "stages/" + sel.stage + ".def",
		];
		lastBoot = { args: args, opts: { mode: "cpu", p1: sel.p1, p2: sel.p2, diff: sel.diff, stage: sel.stage } };
		window.__kyleBoot(args, lastBoot.opts);
	}

	function startHost() {
		var code = window.KyleLobby.genCode(6);
		showScreen("host-wait");
		document.getElementById("host-code").textContent = code;
		document.getElementById("host-status").textContent = "Waiting for your friend to join...";
		showError("host-error", "");
		window.KyleLobby.host({
			code: code,
			char: sel.lobbyChar,
			stage: sel.lobbyStage,
			onCode: function (next) {
				document.getElementById("host-code").textContent = next;
			},
			onWaiting: function (actual) {
				document.getElementById("host-code").textContent = actual;
				document.getElementById("host-status").textContent = "Waiting for your friend to join...";
			},
			onStart: function (config) {
				startOnline(config);
			},
			onError: function (msg) {
				showScreen("lobby");
				showError("host-error", msg);
			},
			onClosed: function () {
				showResult("FRIEND LEFT", "The other player disconnected.", false);
			},
		});
	}

	function startJoin() {
		var input = document.getElementById("join-code");
		var code = window.KyleLobby.cleanCode(input ? input.value : "");
		if (code.length !== 6) {
			showError("join-error", "Enter the 6-character lobby code.");
			return;
		}
		showError("join-error", "");
		showScreen("join-wait");
		document.getElementById("join-status").textContent = "Connecting to lobby " + code + "...";
		showError("join-wait-error", "");
		window.KyleLobby.join({
			code: code,
			char: sel.joinChar,
			onStatus: function (msg) {
				document.getElementById("join-status").textContent = msg;
			},
			onStart: function (config) {
				startOnline(config);
			},
			onError: function (msg) {
				showScreen("lobby");
				showError("join-error", msg);
			},
			onClosed: function () {
				showResult("FRIEND LEFT", "The other player disconnected.", false);
			},
		});
	}

	function startOnline(config) {
		var args = [
			"-p1", config.p1,
			"-p2", config.p2,
			"-s", "stages/" + config.stage + ".def",
		];
		// The guest is player 2 in the engine. Give player 2 the player-1
		// key map so the same touch pad and arrow keys control the guest's
		// fighter on both sides of the lobby.
		if (config.role === "guest") args.push("-p2.input", "1");
		args.push("-ip", config.role === "host" ? "" : config.code);
		lastBoot = { args: args, opts: { mode: "online", role: config.role, p1: config.p1, p2: config.p2, stage: config.stage, code: config.code } };
		window.__kyleBoot(args, lastBoot.opts);
	}

	function showResult(title, sub, canRematch) {
		if (!resultEl) return;
		document.body.classList.remove("in-fight");
		resultEl.innerHTML = '<div class="kr-panel"><h2 class="kr-title">' + esc(title) + '</h2>' +
			'<p class="kr-sub">' + esc(sub || "") + "</p><div class=\"kr-buttons\">" +
			(canRematch ? '<button type="button" class="km-btn primary wide" data-result="rematch">REMATCH</button>' : "") +
			'<button type="button" class="km-btn wide" data-result="menu">MAIN MENU</button>' +
			"</div></div>";
		resultEl.classList.add("show");
		resultEl.onclick = function (e) {
			var t = e.target.closest("[data-result]");
			if (!t) return;
			var action = t.getAttribute("data-result");
			if (action === "rematch" && lastBoot) {
				try { sessionStorage.setItem("kyle_rematch", JSON.stringify(lastBoot)); } catch (err) { /* ignore */ }
			} else {
				try { sessionStorage.removeItem("kyle_rematch"); } catch (err) { /* ignore */ }
			}
			location.reload();
		};
	}

	window.__kyleOnEngineExit = function (code, opts) {
		var cpu = opts && opts.mode === "cpu";
		if (code && code !== 0) {
			showResult("MATCH OVER", "The fight stopped. Try again.", cpu);
		} else {
			showResult("MATCH OVER", "Good fight. Run it back?", cpu);
		}
	};

	window.__kyleExitToMenu = function () {
		if (window.KyleLobby) window.KyleLobby.cancel();
		try { sessionStorage.removeItem("kyle_rematch"); } catch (e) { /* ignore */ }
		location.reload();
	};

	window.__kyleLobbyDisconnected = function () {
		showResult("FRIEND LEFT", "The other player disconnected.", false);
	};

	// Rematch: the engine is gone after a match, so reload and auto-start the
	// same command-line fight. The stored record is removed before boot.
	function autostart() {
		var raw = null;
		try { raw = sessionStorage.getItem("kyle_rematch"); } catch (e) { /* ignore */ }
		if (!raw) return false;
		try { sessionStorage.removeItem("kyle_rematch"); } catch (e) { /* ignore */ }
		var data = JSON.parse(raw);
		if (!data || !data.args) return false;
		lastBoot = data;
		window.__kyleBoot(data.args, data.opts);
		return true;
	}

	render();
	if (!autostart()) showScreen("main");
})();
