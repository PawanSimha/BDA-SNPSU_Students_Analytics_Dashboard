/* ==========================================================================
   SNPSU public landing page
   Progress bar · floating navigation · scroll reveals · counters · live chart
   · department explorer · gallery lightbox · feedback form · client logging
   ========================================================================== */
(function () {
    "use strict";

    var csrfMeta = document.querySelector('meta[name="csrf-token"]');
    var csrfToken = csrfMeta ? csrfMeta.getAttribute("content") : "";
    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* ----------------------------------------------------------------------
       Client-side error + event logging → logs/client.log via /api/client-log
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
            }).catch(function () { /* logging must never break the page */ });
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
        logEvent("page-load", "Landing page loaded", { level: "info" });
    });

    /* ----------------------------------------------------------------------
       Reading JSON payloads embedded by the server
       ---------------------------------------------------------------------- */
    function readJson(id, fallback) {
        var node = document.getElementById(id);
        if (!node) return fallback;
        try {
            return JSON.parse(node.textContent || "null") || fallback;
        } catch (err) {
            logEvent("payload-parse", "Could not parse #" + id, { level: "warn" });
            return fallback;
        }
    }

    var landingData = readJson("landing-data", {});
    var departments = readJson("departments-data", []);
    var gallery = readJson("gallery-data", []);

    /* ----------------------------------------------------------------------
       Header state + scroll progress
       ---------------------------------------------------------------------- */
    var header = document.getElementById("lpHeader");
    var progress = document.getElementById("lpProgress");
    var ticking = false;

    function onScroll() {
        var y = window.scrollY || window.pageYOffset || 0;
        if (header) header.classList.toggle("is-scrolled", y > 12);
        if (progress) {
            var doc = document.documentElement;
            var max = doc.scrollHeight - window.innerHeight;
            var ratio = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
            progress.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
        }
        ticking = false;
    }

    window.addEventListener("scroll", function () {
        if (!ticking) {
            ticking = true;
            window.requestAnimationFrame(onScroll);
        }
    }, { passive: true });
    onScroll();

    /* ----------------------------------------------------------------------
       Mobile navigation
       ---------------------------------------------------------------------- */
    var navToggle = document.querySelector(".lp-nav-toggle");
    var navLinks = document.getElementById("lpNavLinks");

    function setMenu(open) {
        if (!navToggle || !navLinks) return;
        navLinks.classList.toggle("is-open", open);
        navToggle.setAttribute("aria-expanded", open ? "true" : "false");
        navToggle.querySelector(".material-symbols-rounded").textContent = open ? "close" : "menu";
    }

    function closeMenu() {
        if (navLinks && navLinks.classList.contains("is-open")) setMenu(false);
    }

    if (navToggle && navLinks) {
        navToggle.addEventListener("click", function (event) {
            event.stopPropagation();
            setMenu(!navLinks.classList.contains("is-open"));
        });
        navLinks.querySelectorAll("a").forEach(function (link) {
            link.addEventListener("click", closeMenu);
        });
        document.addEventListener("click", function (event) {
            if (!navLinks.classList.contains("is-open")) return;
            if (navLinks.contains(event.target) || navToggle.contains(event.target)) return;
            closeMenu();
        });
    }

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") closeMenu();
    });
    window.addEventListener("resize", function () {
        if (window.innerWidth > 860) closeMenu();
    });

    /* ----------------------------------------------------------------------
       Scroll reveal
       ---------------------------------------------------------------------- */
    var revealItems = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
    if ("IntersectionObserver" in window && !reduceMotion) {
        var revealObserver = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add("is-visible");
                    revealObserver.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
        revealItems.forEach(function (item) { revealObserver.observe(item); });
    } else {
        revealItems.forEach(function (item) { item.classList.add("is-visible"); });
    }

    /* ----------------------------------------------------------------------
       Animated number counters
       ---------------------------------------------------------------------- */
    function animateCounter(el) {
        var target = parseFloat(el.getAttribute("data-count"));
        if (!isFinite(target)) return;
        var decimals = parseInt(el.getAttribute("data-decimals") || "0", 10) || 0;
        var suffix = el.querySelector("small");
        var suffixMarkup = suffix ? suffix.outerHTML : "";

        function paint(value) {
            el.innerHTML = value.toFixed(decimals) + suffixMarkup;
        }

        if (reduceMotion) {
            paint(target);
            return;
        }

        var duration = 1100;
        var start = null;
        function step(ts) {
            if (start === null) start = ts;
            var t = Math.min(1, (ts - start) / duration);
            var eased = 1 - Math.pow(1 - t, 3);
            paint(target * eased);
            if (t < 1) window.requestAnimationFrame(step);
            else paint(target);
        }
        window.requestAnimationFrame(step);
    }

    var counters = Array.prototype.slice.call(document.querySelectorAll("[data-count]"));
    if ("IntersectionObserver" in window && counters.length) {
        var counterObserver = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    animateCounter(entry.target);
                    counterObserver.unobserve(entry.target);
                }
            });
        }, { threshold: 0.4 });
        counters.forEach(function (el) { counterObserver.observe(el); });
    }

    /* ----------------------------------------------------------------------
       Hero chart — average CGPA by semester (Chart.js, data from MongoDB)
       ---------------------------------------------------------------------- */
    function initHeroChart() {
        var canvas = document.getElementById("heroChart");
        if (!canvas || typeof window.Chart === "undefined") return;
        var series = landingData.semesters || {};
        var labels = series.labels || [];
        var values = series.cgpa || series.values || [];
        if (!landingData.hasData || !labels.length) return;

        var ctx = canvas.getContext("2d");
        var gradient = ctx.createLinearGradient(0, 0, 0, canvas.clientHeight || 178);
        gradient.addColorStop(0, "rgba(0, 25, 96, 0.95)");
        gradient.addColorStop(1, "rgba(31, 86, 199, 0.55)");

        try {
            new window.Chart(ctx, {
                type: "bar",
                data: {
                    labels: labels,
                    datasets: [{
                        label: "Average CGPA",
                        data: values,
                        backgroundColor: gradient,
                        hoverBackgroundColor: "#B88A4E",
                        borderRadius: 8,
                        borderSkipped: false,
                        maxBarThickness: 46
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    animation: reduceMotion ? false : { duration: 900, easing: "easeOutQuart" },
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            backgroundColor: "#0B1B36",
                            padding: 10,
                            cornerRadius: 10,
                            displayColors: false,
                            titleFont: { family: "'Plus Jakarta Sans', sans-serif", weight: "700" },
                            bodyFont: { family: "'JetBrains Mono', monospace", size: 11 },
                            callbacks: {
                                label: function (item) { return "Avg CGPA " + Number(item.raw).toFixed(2); }
                            }
                        }
                    },
                    scales: {
                        x: {
                            grid: { display: false },
                            border: { display: false },
                            ticks: {
                                color: "#55627A",
                                font: { family: "'Inter', sans-serif", size: 11, weight: "600" }
                            }
                        },
                        y: {
                            beginAtZero: true,
                            suggestedMax: 10,
                            grid: { color: "rgba(0, 25, 96, 0.07)", drawTicks: false },
                            border: { display: false },
                            ticks: {
                                stepSize: 2,
                                padding: 8,
                                color: "#8590A3",
                                font: { family: "'JetBrains Mono', monospace", size: 10 }
                            }
                        }
                    }
                }
            });
        } catch (err) {
            logEvent("chart-init", "Hero chart failed: " + (err && err.message ? err.message : err));
        }
    }
    initHeroChart();

    /* ----------------------------------------------------------------------
       Department explorer (tabs with keyboard support)
       ---------------------------------------------------------------------- */
    var explorer = document.querySelector("[data-dept-explorer]");
    if (explorer && departments.length) {
        var tabs = Array.prototype.slice.call(explorer.querySelectorAll(".lp-dept-row"));
        var panel = document.getElementById("deptPanel");
        var els = {
            name: document.getElementById("deptPanelName"),
            students: document.getElementById("deptPanelStudents"),
            desc: document.getElementById("deptPanelDesc"),
            cgpa: document.getElementById("deptMetricCgpa"),
            attendance: document.getElementById("deptMetricAttendance"),
            eligible: document.getElementById("deptMetricEligible"),
            active: document.getElementById("deptMetricActive"),
            barCgpa: document.getElementById("deptBarCgpa"),
            barAttendance: document.getElementById("deptBarAttendance"),
            barEligible: document.getElementById("deptBarEligible"),
            barActive: document.getElementById("deptBarActive"),
            note: document.getElementById("deptPanelNote")
        };

        var NOTES = {
            top: "{name} currently leads the institution with an average CGPA of {cgpa} across {students} students.",
            steady: "{name} is tracking steadily — {eligible}% of its students meet the eligibility rule right now.",
            watch: "{name} may benefit from focused support: {eligible}% are eligible and {active}% meet the attendance rule."
        };

        function pickNote(dept, index) {
            var eligible = Number(dept.eligible_rate || 0);
            var active = Number(dept.active_rate || 0);
            var template = index === 0 ? NOTES.top : (eligible >= 85 && active >= 85 ? NOTES.steady : NOTES.watch);
            return template
                .replace("{name}", dept.department)
                .replace("{cgpa}", Number(dept.avg_cgpa || 0).toFixed(2))
                .replace("{students}", String(dept.students || 0))
                .replace("{eligible}", eligible.toFixed(1))
                .replace("{active}", active.toFixed(1));
        }

        function selectDept(index, focusTab) {
            var dept = departments[index];
            if (!dept) return;

            tabs.forEach(function (tab, i) {
                var active = i === index;
                tab.classList.toggle("is-active", active);
                tab.setAttribute("aria-selected", active ? "true" : "false");
                tab.setAttribute("tabindex", active ? "0" : "-1");
            });
            if (panel) panel.setAttribute("aria-labelledby", "dept-tab-" + index);
            if (focusTab && tabs[index]) tabs[index].focus();

            var cgpa = Number(dept.avg_cgpa || 0);
            var attendance = Number(dept.avg_attendance || 0);
            var eligibleRate = Number(dept.eligible_rate || 0);
            var activeRate = Number(dept.active_rate || 0);

            if (els.name) els.name.textContent = dept.department;
            if (els.students) els.students.textContent = String(dept.students || 0);
            if (els.desc) {
                els.desc.textContent = "A closer look at how " + dept.students + " students in " +
                    dept.department + " are performing and attending classes this semester.";
            }
            if (els.cgpa) els.cgpa.textContent = cgpa.toFixed(2);
            if (els.attendance) els.attendance.innerHTML = attendance.toFixed(1) + "<small>%</small>";
            if (els.eligible) els.eligible.innerHTML = eligibleRate.toFixed(1) + "<small>%</small>";
            if (els.active) els.active.innerHTML = activeRate.toFixed(1) + "<small>%</small>";
            if (els.barCgpa) els.barCgpa.style.width = Math.min(100, cgpa * 10).toFixed(1) + "%";
            if (els.barAttendance) els.barAttendance.style.width = Math.max(0, Math.min(100, attendance)).toFixed(1) + "%";
            if (els.barEligible) els.barEligible.style.width = Math.max(0, Math.min(100, eligibleRate)).toFixed(1) + "%";
            if (els.barActive) els.barActive.style.width = Math.max(0, Math.min(100, activeRate)).toFixed(1) + "%";
            if (els.note) {
                var noteIcon = els.note.querySelector(".material-symbols-rounded");
                var noteText = document.createTextNode(" " + pickNote(dept, index));
                els.note.textContent = "";
                if (noteIcon) els.note.appendChild(noteIcon);
                els.note.appendChild(noteText);
            }
        }

        tabs.forEach(function (tab, index) {
            tab.addEventListener("click", function () { selectDept(index, false); });
            tab.addEventListener("keydown", function (event) {
                var next = null;
                if (event.key === "ArrowDown" || event.key === "ArrowRight") next = (index + 1) % tabs.length;
                else if (event.key === "ArrowUp" || event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
                else if (event.key === "Home") next = 0;
                else if (event.key === "End") next = tabs.length - 1;
                if (next !== null) {
                    event.preventDefault();
                    selectDept(next, true);
                }
            });
        });
    }

    /* ----------------------------------------------------------------------
       Chart gallery lightbox
       ---------------------------------------------------------------------- */
    var lightbox = document.getElementById("lpLightbox");
    if (lightbox && gallery.length) {
        var lbImg = document.getElementById("lightboxImg");
        var lbTitle = document.getElementById("lightboxTitle");
        var lbCaption = document.getElementById("lightboxCaption");
        var lbCount = document.getElementById("lightboxCount");
        var lbPrev = document.getElementById("lightboxPrev");
        var lbNext = document.getElementById("lightboxNext");
        var currentIndex = 0;
        var lastFocused = null;

        function renderSlide(index) {
            currentIndex = (index + gallery.length) % gallery.length;
            var item = gallery[currentIndex];
            lbImg.src = item.url;
            lbImg.alt = item.title;
            lbTitle.textContent = item.title;
            lbCaption.textContent = item.caption;
            lbCount.textContent = "Chart " + String(currentIndex + 1).padStart(2, "0") + " of " + String(gallery.length).padStart(2, "0");
        }

        function openLightbox(index) {
            lastFocused = document.activeElement;
            renderSlide(index);
            lightbox.hidden = false;
            document.body.style.overflow = "hidden";
            var closeBtn = lightbox.querySelector(".lp-lightbox-close");
            if (closeBtn) closeBtn.focus();
        }

        function closeLightbox() {
            lightbox.hidden = true;
            document.body.style.overflow = "";
            if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
        }

        document.querySelectorAll("[data-gallery-index]").forEach(function (button) {
            button.addEventListener("click", function () {
                openLightbox(parseInt(button.getAttribute("data-gallery-index") || "0", 10) || 0);
            });
        });

        lightbox.querySelectorAll("[data-lightbox-close]").forEach(function (control) {
            control.addEventListener("click", closeLightbox);
        });
        if (lbPrev) lbPrev.addEventListener("click", function () { renderSlide(currentIndex - 1); });
        if (lbNext) lbNext.addEventListener("click", function () { renderSlide(currentIndex + 1); });

        document.addEventListener("keydown", function (event) {
            if (lightbox.hidden) return;
            if (event.key === "Escape") { event.preventDefault(); closeLightbox(); }
            else if (event.key === "ArrowLeft") { event.preventDefault(); renderSlide(currentIndex - 1); }
            else if (event.key === "ArrowRight") { event.preventDefault(); renderSlide(currentIndex + 1); }
            else if (event.key === "Tab") {
                var focusables = lightbox.querySelectorAll("button:not([hidden])");
                if (!focusables.length) return;
                var first = focusables[0];
                var last = focusables[focusables.length - 1];
                if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
                else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
            }
        });
    }

    /* ----------------------------------------------------------------------
       Feedback form
       ---------------------------------------------------------------------- */
    var feedbackForm = document.getElementById("feedbackForm");
    if (feedbackForm) {
        var feedbackStatus = document.getElementById("feedbackStatus");
        var feedbackSubmit = document.getElementById("feedbackSubmit");
        var feedbackPromise = document.getElementById("feedbackPromise");
        var feedbackThanks = document.getElementById("feedbackThanks");
        var feedbackThanksText = document.getElementById("feedbackThanksText");
        var feedbackAgain = document.getElementById("feedbackAgain");
        var feedbackComment = document.getElementById("feedbackComment");
        var submitLabel = feedbackSubmit ? feedbackSubmit.innerHTML : "";

        function setStatus(message, isError) {
            if (!feedbackStatus) return;
            feedbackStatus.textContent = message || "";
            feedbackStatus.classList.toggle("is-error", Boolean(isError));
        }

        feedbackForm.addEventListener("submit", function (event) {
            event.preventDefault();
            var chosen = feedbackForm.querySelector('input[name="rating"]:checked');
            if (!chosen) {
                setStatus("Please choose Helpful, Clear or Confusing first.", true);
                var firstOption = feedbackForm.querySelector('input[name="rating"]');
                if (firstOption) firstOption.focus();
                return;
            }

            var payload = {
                rating: chosen.value,
                comment: (feedbackComment && feedbackComment.value || "").trim(),
                page: window.location.pathname
            };
            if (feedbackComment) feedbackComment.classList.remove("is-invalid");

            if (feedbackSubmit) {
                feedbackSubmit.disabled = true;
                feedbackSubmit.innerHTML = 'Sending… <span class="material-symbols-rounded" aria-hidden="true">progress_activity</span>';
            }
            setStatus("");

            fetch("/api/feedback", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-CSRF-Token": csrfToken
                },
                body: JSON.stringify(payload)
            }).then(function (response) {
                return response.json().catch(function () { return {}; }).then(function (data) {
                    return { ok: response.ok, status: response.status, data: data };
                });
            }).then(function (result) {
                if (!result.ok || !result.data.ok) {
                    if (result.status === 400 && result.data && result.data.message) {
                        setStatus(result.data.message, true);
                    } else {
                        setStatus("Something went wrong sending your note. Please try again.", true);
                    }
                    logEvent("feedback-failed", "Feedback request failed status=" + result.status, { level: "warn" });
                    return;
                }
                logEvent("feedback-sent", "Feedback submitted rating=" + payload.rating, { level: "info" });
                if (feedbackThanksText) {
                    feedbackThanksText.textContent = result.data.persisted === false
                        ? "Your response was received, though it could not be stored because the database is offline."
                        : "We have received your response and it is being reviewed by the academic office.";
                }
                if (feedbackPromise) feedbackPromise.hidden = true;
                if (feedbackThanks) feedbackThanks.hidden = false;
                feedbackForm.reset();
            }).catch(function (err) {
                setStatus("You appear to be offline. Please check your connection and try again.", true);
                logEvent("feedback-network", err && err.message ? err.message : String(err), { level: "error" });
            }).finally(function () {
                if (feedbackSubmit) {
                    feedbackSubmit.disabled = false;
                    feedbackSubmit.innerHTML = submitLabel;
                }
            });
        });

        if (feedbackAgain) {
            feedbackAgain.addEventListener("click", function () {
                if (feedbackThanks) feedbackThanks.hidden = true;
                if (feedbackPromise) feedbackPromise.hidden = false;
                setStatus("");
                var firstOption = feedbackForm.querySelector('input[name="rating"]');
                if (firstOption) firstOption.focus();
            });
        }
    }
})();
