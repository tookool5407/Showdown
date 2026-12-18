// lobby.js -- online lobby codes and the WebRTC byte pipe for Ikemen netplay.
//
// The browser build of Ikemen GO cannot open TCP sockets, so the engine's
// netplay code talks to window.__ikemenNet instead. PeerJS (free public
// broker) opens a WebRTC data channel between two players by lobby code.
// The same channel carries a small lobby handshake (JSON objects) first and
// then the engine's netplay byte stream (binary).
"use strict";

(function () {
	var PREFIX = "kylejob-";
	var CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

	function genCode(n) {
		var out = "";
		for (var i = 0; i < n; i++) {
			out += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
		}
		return out;
	}

	function makeDeferred() {
		var d = {};
		d.promise = new Promise(function (resolve, reject) {
			d.resolve = resolve;
			d.reject = reject;
		});
		return d;
	}

	function toU8(data) {
		if (data instanceof Uint8Array) return data;
		if (data instanceof ArrayBuffer) return new Uint8Array(data);
		if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
		return null;
	}

	function isLobbyMsg(data) {
		return !!data && typeof data === "object" && typeof data.t === "string" && !toU8(data);
	}

	function cleanChar(v) {
		var s = String(v || "").toLowerCase();
		return /^[a-z0-9_]+$/.test(s) ? s : "kyle";
	}

	function cleanStage(v) {
		var s = String(v || "").toLowerCase();
		return /^[a-z0-9_]+$/.test(s) ? s : "livingroom";
	}

	function cleanCode(v) {
		return String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
	}

	function friendlyError(err) {
		var t = err && err.type;
		if (t === "peer-unavailable") return "No lobby found with that code. Check the code and try again.";
		if (t === "unavailable-id") return "That lobby code is busy. Tap Create Lobby again.";
		if (t === "network" || t === "server-error" || t === "socket-error" || t === "socket-closed") {
			return "Cannot reach the lobby service. Check your internet connection and try again.";
		}
		if (t === "webrtc") return "Could not connect to the other player. Try again.";
		if (t === "invalid-id") return "That lobby code is not valid. Use 6 letters or numbers.";
		return "Lobby error: " + (err && err.message ? err.message : (t || "unknown"));
	}

	var state = {
		role: null,
		code: null,
		phase: "idle", // idle | lobby | starting | engine | closed
		peer: null,
		conn: null,
		recv: null,
		queue: [],
		hostDeferred: null,
		joinDeferred: null,
		onDisconnected: null,
		onHostCodeChanged: null,
		joinTimer: 0,
	};

	function cleanup() {
		clearTimeout(state.joinTimer);
		state.joinTimer = 0;
		if (state.conn) {
			try { state.conn.close(); } catch (e) { /* ignore */ }
		}
		if (state.peer) {
			try { state.peer.destroy(); } catch (e) { /* ignore */ }
		}
		state.conn = null;
		state.peer = null;
		state.hostDeferred = null;
		state.joinDeferred = null;
		state.recv = null;
		state.queue = [];
		state.phase = "idle";
		state.role = null;
		state.code = null;
		state.onDisconnected = null;
		state.onHostCodeChanged = null;
	}

	function pushBinary(data) {
		var u8 = toU8(data);
		if (!u8 || u8.length === 0) return;
		if (state.recv) {
			try { state.recv(u8); } catch (e) { console.error("lobby: recv failed", e); }
		} else {
			state.queue.push(u8);
		}
	}

	function flushQueue() {
		if (!state.recv) return;
		while (state.queue.length) {
			var u8 = state.queue.shift();
			try { state.recv(u8); } catch (e) { console.error("lobby: recv failed", e); }
		}
	}

	function disconnected() {
		if (state.phase === "closed") return;
		state.phase = "closed";
		var cb = state.onDisconnected;
		state.onDisconnected = null;
		if (typeof cb === "function") cb();
	}

	// ---- host -------------------------------------------------------------
	function startHost(opts) {
		cleanup();
		state.role = "host";
		state.phase = "lobby";
		state.hostDeferred = makeDeferred();
		state.onHostCodeChanged = opts.onCode || null;
		state.onDisconnected = opts.onClosed || null;

		function attempt(code, tries) {
			if (state.phase !== "lobby") return;
			var peer;
			try {
				peer = new Peer(PREFIX + code, { debug: 0 });
			} catch (e) {
				opts.onError && opts.onError(friendlyError(e));
				return;
			}
			state.peer = peer;
			var opened = false;

			peer.on("open", function () {
				opened = true;
				state.code = code;
				opts.onWaiting && opts.onWaiting(code);
			});

			peer.on("connection", function (conn) {
				if (state.phase !== "lobby" || (state.conn && state.conn.open)) {
					try { conn.close(); } catch (e) { /* ignore */ }
					return;
				}
				state.conn = conn;
				conn.on("data", function (data) {
					if (state.phase === "lobby" && isLobbyMsg(data) && data.t === "hello") {
						var guestChar = cleanChar(data.char);
						var config = {
							t: "start",
							p1: cleanChar(opts.char),
							p2: guestChar,
							stage: cleanStage(opts.stage),
						};
						state.phase = "engine";
						try { conn.send(config); } catch (e) { /* engine will fail below */ }
						if (state.hostDeferred) state.hostDeferred.resolve();
						opts.onStart && opts.onStart({
							role: "host",
							p1: config.p1,
							p2: config.p2,
							stage: config.stage,
							code: code,
						});
						return;
					}
					if (state.phase === "engine") pushBinary(data);
				});
				conn.on("close", function () {
					if (state.phase === "engine") disconnected();
					else if (state.phase === "lobby") {
						state.conn = null;
						opts.onWaiting && opts.onWaiting(code);
					}
				});
				conn.on("error", function (err) {
					console.warn("lobby: host connection error", err);
					if (state.phase === "engine") disconnected();
				});
			});

			peer.on("error", function (err) {
				if (state.phase !== "lobby") return;
				if (!opened && err && err.type === "unavailable-id" && tries < 5) {
					try { peer.destroy(); } catch (e) { /* ignore */ }
					var next = genCode(6);
					state.onHostCodeChanged && state.onHostCodeChanged(next);
					attempt(next, tries + 1);
					return;
				}
				opts.onError && opts.onError(friendlyError(err));
			});
		}

		attempt(opts.code || genCode(6), 0);
	}

	// ---- guest ------------------------------------------------------------
	function startJoin(opts) {
		cleanup();
		var code = cleanCode(opts.code);
		state.role = "join";
		state.phase = "lobby";
		state.code = code;
		state.joinDeferred = makeDeferred();
		state.onDisconnected = opts.onClosed || null;

		if (code.length !== 6) {
			state.phase = "idle";
			opts.onError && opts.onError("Enter the 6-character lobby code.");
			return;
		}

		var peer;
		try {
			peer = new Peer({ debug: 0 });
		} catch (e) {
			state.phase = "idle";
			opts.onError && opts.onError(friendlyError(e));
			return;
		}
		state.peer = peer;
		var started = false;

		function fail(msg) {
			if (state.phase !== "lobby") return;
			clearTimeout(state.joinTimer);
			state.phase = "idle";
			if (state.joinDeferred) state.joinDeferred.reject(new Error(msg));
			state.joinDeferred = null;
			opts.onError && opts.onError(msg);
		}

		peer.on("open", function () {
			if (state.phase !== "lobby") return;
			var conn;
			try {
				conn = peer.connect(PREFIX + code, { reliable: true });
			} catch (e) {
				fail(friendlyError(e));
				return;
			}
			state.conn = conn;

			conn.on("open", function () {
				if (state.phase !== "lobby") return;
				clearTimeout(state.joinTimer);
				try { conn.send({ t: "hello", char: cleanChar(opts.char) }); } catch (e) { /* host will fail */ }
				opts.onStatus && opts.onStatus("Connected. Waiting for host to start...");
			});

			conn.on("data", function (data) {
				if (state.phase === "lobby" && isLobbyMsg(data) && data.t === "start" && !started) {
					started = true;
					clearTimeout(state.joinTimer);
					state.phase = "engine";
					if (state.joinDeferred) state.joinDeferred.resolve();
					opts.onStart && opts.onStart({
						role: "guest",
						p1: cleanChar(data.p1),
						p2: cleanChar(data.p2),
						stage: cleanStage(data.stage),
						code: code,
					});
					return;
				}
				if (state.phase === "engine") pushBinary(data);
			});

			conn.on("close", function () {
				if (state.phase === "lobby") fail("The lobby closed before the fight started.");
				else if (state.phase === "engine") disconnected();
			});
			conn.on("error", function (err) {
				console.warn("lobby: guest connection error", err);
				if (state.phase === "lobby") fail("Could not connect to the lobby. Try again.");
				else if (state.phase === "engine") disconnected();
			});
		});

		peer.on("error", function (err) {
			fail(friendlyError(err));
		});

		state.joinTimer = setTimeout(function () {
			fail("Could not reach the lobby. Check the code and try again.");
		}, 15000);

		opts.onStatus && opts.onStatus("Connecting to lobby " + code + "...");
	}

	// ---- engine transport -------------------------------------------------
	var net = {
		waitHost: function () {
			if (state.conn && state.conn.open) return Promise.resolve();
			if (!state.hostDeferred) state.hostDeferred = makeDeferred();
			return state.hostDeferred.promise;
		},
		waitJoin: function () {
			if (state.conn && state.conn.open && state.phase === "engine") return Promise.resolve();
			if (!state.joinDeferred) state.joinDeferred = makeDeferred();
			return state.joinDeferred.promise;
		},
		setRecv: function (fn) {
			state.recv = fn;
			flushQueue();
		},
		send: function (u8) {
			try {
				state.conn.send(u8);
				return true;
			} catch (e) {
				return false;
			}
		},
		close: function () {
			cleanup();
		},
		state: function () {
			return { role: state.role, code: state.code, phase: state.phase, open: !!(state.conn && state.conn.open) };
		},
	};

	window.__ikemenNet = net;

	window.KyleLobby = {
		genCode: genCode,
		cleanCode: cleanCode,
		host: startHost,
		join: startJoin,
		cancel: cleanup,
		state: net.state,
	};
})();
