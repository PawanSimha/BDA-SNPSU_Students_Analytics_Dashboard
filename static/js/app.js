/* Global application behaviour: navigation drawer, flash messages, confirmations,
   password visibility and browser-side error logging. */
(function () {
    "use strict";

    var body = document.body;
    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* ----------------------------------------------------------------------
       Browser error + event logging → /api/client-log → logs/client.log
       ---------------------------------------------------------------------- */
    var logQueue = [];
    var logTimer = null;

    function sendLog(entry) {
        var payload = JSON.stringify(entry);
        try {
            if (navigator.sendBeacon) {
                var blob = new Blob([payload], { type: "application/json" });
                if (navigator.sendBeacon("/api/client-log", blob)) return;
            }
        } catch (err) { /* fall through to fetch */ }
        try {
            fetch("/api/client-log", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: payload,
                keepalive: true
            }).catch(function () { /* never let logging break the page */ });
        } catch (err) { /* ignore */ }
    }

    function logEvent(kind, message, extra) {
        var entry = {
            level: (extra && extra.level) || "error",
            kind: kind,
            message: String(message || "").slice(0, 1200),
            source: (extra && extra.source) || "",
            line: (extra && extra.line) || "",
            page: window.location.pathname + window.location.search
        };
        if (reduceMotion) {
            sendLog(entry);
            return;
        }
        logQueue.push(entry);
        if (logTimer) return;
        logTimer = window.setTimeout(function () {
            var batch = logQueue.splice(0, 6);
            logTimer = null;
            batch.forEach(sendLog);
        }, 120);
    }

    window.addEventListener("error", function (event) {
        if (event && event.message) {
            logEvent("js-error", event.message, {
                source: event.filename || "",
                line: event.lineno || ""
            });
        }
    });

    window.addEventListener("unhandledrejection", function (event) {
        var reason = event && event.reason;
        logEvent("unhandled-rejection", (reason && (reason.stack || reason.message)) || String(reason));
    });

    window.addEventListener("load", function () {
        logEvent("page-load", "Application page loaded", { level: "info" });
    });

    /* ----------------------------------------------------------------------
       Sidebar drawer
       ---------------------------------------------------------------------- */
    var toggle = document.querySelector("[data-nav-toggle]");
    var closeControls = document.querySelectorAll("[data-nav-close]");

    function setNav(open) {
        body.classList.toggle("nav-open", open);
        if (toggle) {
            toggle.setAttribute("aria-expanded", open ? "true" : "false");
        }
    }

    if (toggle) {
        toggle.addEventListener("click", function () {
            setNav(!body.classList.contains("nav-open"));
        });
    }

    closeControls.forEach(function (control) {
        control.addEventListener("click", function () {
            setNav(false);
            if (toggle) toggle.focus();
        });
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && body.classList.contains("nav-open")) {
            setNav(false);
            if (toggle) toggle.focus();
        }
    });

    window.addEventListener("resize", function () {
        if (window.innerWidth > 1024) setNav(false);
    });

    // Dismissible flash messages.
    document.querySelectorAll("[data-dismiss]").forEach(function (button) {
        button.addEventListener("click", function () {
            var alert = button.closest(".alert");
            if (alert) alert.remove();
        });
    });

    // Destructive actions ask for confirmation.
    document.querySelectorAll("[data-confirm]").forEach(function (form) {
        form.addEventListener("submit", function (event) {
            var message = form.getAttribute("data-confirm") || "Are you sure?";
            if (!window.confirm(message)) {
                event.preventDefault();
            }
        });
    });

    // Show / hide the password on the sign-in screen.
    document.querySelectorAll("[data-password-toggle]").forEach(function (button) {
        var field = button.parentElement ? button.parentElement.querySelector("input") : null;
        if (!field) return;
        button.addEventListener("click", function () {
            var reveal = field.type === "password";
            field.type = reveal ? "text" : "password";
            button.setAttribute("aria-pressed", reveal ? "true" : "false");
            button.setAttribute("aria-label", reveal ? "Hide password" : "Show password");
            var icon = button.querySelector(".material-symbols-rounded");
            if (icon) icon.textContent = reveal ? "visibility_off" : "visibility";
            field.focus();
        });
    });

    // Mark the current date in the top bar without depending on the server clock.
    var dateEl = document.querySelector("[data-current-date]");
    if (dateEl) {
        try {
            dateEl.textContent = new Date().toLocaleDateString(undefined, {
                day: "2-digit",
                month: "short",
                year: "numeric"
            });
        } catch (err) {
            /* keep the server-rendered value */
        }
    }

    // Surface unexpected submit failures to the log and restore the button.
    document.querySelectorAll("form").forEach(function (form) {
        form.addEventListener("submit", function () {
            var submit = form.querySelector('button[type="submit"]');
            if (submit && !form.hasAttribute("data-no-pending")) {
                window.setTimeout(function () {
                    submit.disabled = false;
                    submit.classList.remove("is-loading");
                }, 6000);
            }
        });
    });
})();
