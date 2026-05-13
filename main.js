(function () {
    // HELPERS

    // Unique ID
    function uid() {
        return (window.crypto && crypto.randomUUID)
            ? crypto.randomUUID()
            : String(Date.now()) + "_" + Math.random();
    }

    // Pomodoro Timer Modes
    function minutesForMode(mode) {
        if (mode === "focus") return 25; // 25 Focus (.5 to test)
        if (mode === "long")  return 15; // 15 Long Break (.4 to test)
        return 5;
    }

    // Mode Label Display
    function modeLabel(mode) {
        if (mode === "focus") return "Focus";
        if (mode === "long")  return "Long Break";
        return "Short Break";
    }

    // Convert Raw Seconds into Formatted Time
    function formatTime(sec) {
        var m = Math.floor(sec / 60);
        var s = sec % 60;
        return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
    }

    // Class Urgency Applier
    function reminderClass(timeStr) {
        var now   = new Date();
        var parts = timeStr.split(":");
        var target = new Date(now);
        target.setHours(Number(parts[0]), Number(parts[1]), 0, 0);

        var diffMin = Math.round((target - now) / 60000);
        if (diffMin < 0)                   return "list-group-item-secondary"; // Past due
        if (diffMin >= 0 && diffMin <= 10) return "list-group-item-danger"; // Under 10 mins
        if (diffMin >= 0 && diffMin <= 30) return "list-group-item-warning"; // Under 30 mins
        return "";
    }

    function formatDisplayTime(timeStr) {
        var parts  = timeStr.split(":");
        var date   = new Date();
        date.setHours(Number(parts[0]), Number(parts[1]), 0, 0);

        return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    }

    // Dark/Light Mode Toggle
    function toggleDarkMode() {
        state.darkMode = !state.darkMode;
        document.documentElement.setAttribute(
            "data-bs-theme", 
            state.darkMode ? "dark" : "light"
        );
    }

    // Shorthand Mithril Redraw for Quick Events
    function redraw() { m.redraw(); }

    // STATE
    var state = {
        // Dark mode
        darkMode: false,

        // Toast
        toastMessage: "", // Holds the current notification text

        // To-Do
        newTask: "", // Tracks what the user is typing in the input field
        filter:  "all", // Current filter: "all", "active", or "done"
        tasks: [
            // Pre-loaded example tasks so the list isn't empty on first load
            { id: uid(), text: "Car Wash", done: true  },
            { id: uid(), text: "Fold Laundry", done: false }
        ],

        // Timer
        mode: "focus", // Current mode: "focus", "short", or "long"
        isRunning: false, // Whether the countdown is actively ticking
        totalSeconds: 25 * 60, // The full duration for the current mode (for progress bar %)
        secondsLeft: 25 * 60, // How many seconds remain on the current countdown
        intervalId: null, // Holds the setInterval reference so we can cancel it

        // Reminders
        newReminderText: "", // Tracks the text input for a new reminder
        newReminderTime: "", // Tracks the time input for a new reminder
        reminders: [] // Array of { id, text, time } reminder objects
    };

    // TO-DO LOGIC

    // Count Open Tasks
    function remaining() {
        return state.tasks.filter(function (t) { return !t.done; }).length;
    }

    // Return Tasks based on Filter
    function filteredTasks() {
        if (state.filter === "active") return state.tasks.filter(function (t) { return !t.done; });
        if (state.filter === "done")   return state.tasks.filter(function (t) { return  t.done; });
        return state.tasks;
    }

    // TIMER LOGIC

    // Reset Timer
    function resetTimer() {
        stopTimer();
        state.totalSeconds = minutesForMode(state.mode) * 60;
        state.secondsLeft  = state.totalSeconds;
    }

    // Start Timer
    function startTimer() {
        if (state.isRunning) return;
        state.isRunning = true;
        state.intervalId = window.setInterval(function () {
            if (state.secondsLeft > 0) {
                state.secondsLeft -= 1;

                // Alert at 5 minutes remaining
                if (state.secondsLeft === 300) { // 300 -> 5mins (set to 15 to test)
                    state.toastMessage = "5 minutes remaining";
                    setTimeout(function () { state.toastMessage = ""; redraw(); }, 5000);
                }
                // Alert at 1 minute remaining
                if (state.secondsLeft === 60) { // 60 -> 1 min (set to 10 to test)
                    state.toastMessage = "1 minute remaining!";
                    setTimeout(function () { state.toastMessage = ""; redraw(); }, 5000);
                }
            } else {
                stopTimer();
            }
            redraw(); // Tell Mithril to re-render since we're outside its event loop
        }, 1000);
    }

    // Stop Timer
    function stopTimer() {
        state.isRunning = false;
        if (state.intervalId) {
            window.clearInterval(state.intervalId);
            state.intervalId = null;
        }
    }

    // Toggle (Start/Stop)
    function toggleTimer() {
        if (state.isRunning) stopTimer();
        else startTimer();
    }

    // Progress Bar
    function progressPercent() {
        if (state.totalSeconds === 0) return 0;
        var elapsed = state.totalSeconds - state.secondsLeft;
        return Math.round((elapsed / state.totalSeconds) * 100);
    }

    // COMPONENT - To-do Section
    var TodoSection = {
        view: function () {
            return m("div.col-12",
                    m("section.card.p-3.shadow-sm.rounded-3", [

                        // To-do Heading
                        m("h2.fs-1.fw-bold.text-center", [m("i.bi.bi-list-check.me-2"), "To-Do"]),

                        // To-Do Interface
                        m("div.row.gx-2", [
                            // Left column - input + stats + filter
                            m("div.col-12.col-md-4", [
                                // Add-task form
                                m("form.d-flex.justify-content-center.align-items-center.flex-wrap.gap-2.mb-3", {
                                    onsubmit: function (e) {
                                        e.preventDefault();
                                        var text = state.newTask.trim();
                                        if (!text) return;
                                        state.tasks.unshift({ id: uid(), text: text, done: false });
                                        state.newTask = "";
                                    }
                                }, [
                                    m("input[type=text][required]", {
                                        placeholder: "Add a task…",
                                        value: state.newTask,
                                        oninput: function (e) { state.newTask = e.target.value; }
                                    }),
                                    m("div.btn-group.my-2", [
                                        m("button.btn.btn-primary.mx-1[type=submit]", [m("i.bi.bi-plus-lg.me-1"), "Add"]),
                                        m("button.btn.btn-outline-secondary[type=button]", {
                                            disabled: !state.tasks.some(function (t) { return t.done; }),
                                            onclick: function () {
                                                state.tasks = state.tasks.filter(function (t) { return !t.done; });
                                            }
                                        }, "Clear done")
                                    ])
                                ]),

                                // Stats row + filter dropdown
                                m("div.d-flex.flex-wrap.justify-content-center.gap-2.my-2", [
                                    m("div.d-flex.flex-column.gap-2", [
                                        m("span.badge.bg-secondary", "Total: " + state.tasks.length),
                                        m("span.badge.bg-primary",   "Remaining: " + remaining()),
                                    ]),
                                    m("label.align-self-start[for=filterSel]", [
                                        "Filter: ",
                                        m("select#filterSel.form-select.form-select-sm.w-auto", {
                                            value: state.filter,
                                            onchange: function (e) { state.filter = e.target.value; }
                                        }, [
                                            m("option[value=all]",    "All"),
                                            m("option[value=active]", "Active"),
                                            m("option[value=done]",   "Done")
                                        ])
                                    ]),
                                ]),
                            ]),

                            // Right column - To-Do Items
                            m("div.col-12.col-md-8", [
                                m("ul.m-2",
                                    filteredTasks().map(function (task) {
                                        return m("li.d-flex.justify-content-center.gap-2.py-2.border-bottom", {
                                            key: task.id,
                                            style: "min-width: 0;"
                                        }, [
                                            m("div", [
                                                m("input.me-2[type=checkbox]", {
                                                    checked: task.done,
                                                    onchange: function () { task.done = !task.done; }
                                                }),
                                                m("span.flex-grow-1.text-truncate" + (task.done ? ".text-decoration-line-through.text-muted" : ""), task.text)
                                            ]),
                                            m("button.btn.btn-sm.btn-outline-danger.flex-shrink-0[type=button]", {
                                                onclick: function () {
                                                    state.tasks = state.tasks.filter(function (t) { return t.id !== task.id; });
                                                }
                                            }, "Delete", m("i.bi.bi-trash.mx-2"))
                                        ]);
                                    })
                                )
                            ])
                        ])
                    ])
                );
            }
    };

    // COMPONENT — Timer Section
    var TimerSection = {
        view: function () {
            return m("div.col-12.col-md-6",
                m("section.card.h-100.p-3.shadow-sm.rounded-3", [

                    m("h2.fs-1.fw-bold.text-center", [m("i.bi.bi-stopwatch.me-2"), "Pomodoro Timer"]),

                    // Mode buttons
                    m("div.btn-group.w-100.gap-2", [
                        m("button.btn.btn-secondary[type=button]", {
                            onclick: function () { state.mode = "focus"; resetTimer(); }
                        }, [m("i.bi.bi-pencil.me-1"), "Focus 25"]),
                        m("button.btn.btn-secondary[type=button]", {
                            onclick: function () { state.mode = "short"; resetTimer(); }
                        }, [m("i.bi.bi-cup-hot.me-1"), "Break 5"]),
                        m("button.btn.btn-secondary[type=button]", {
                            onclick: function () { state.mode = "long"; resetTimer(); }
                        }, [m("i.bi.bi-fork-knife.me-1"), "Break 15"])
                    ]),

                    // Mode label
                    m("div.text-center.mt-2",
                        m("span.badge.bg-primary.ms-2", modeLabel(state.mode))
                    ),

                    // Toast alert
                    state.toastMessage
                    ? m("div.alert.alert-warning.d-flex.align-items-center.justify-content-between.py-2.fade.show",
                        { role: "alert" }, [
                            m("span.flex-grow-1.text-center", m("strong", state.toastMessage)),
                            m("button.btn-close.flex-shrink-0.ms-2[type=button]", {
                                "aria-label": "Close",
                                onclick: function () { state.toastMessage = ""; }
                            })
                        ]
                    )
                    : null,

                    // Countdown display
                    m("p.display-3.fw-bold.text-center.my-3", formatTime(state.secondsLeft)),

                    // Progress bar
                    m("div.progress.my-2", { style: "height: 8px" }, [
                        m("div.progress-bar.bg-success", {
                            role: "progressbar",
                            "aria-valuenow": progressPercent(),
                            "aria-valuemin": "0",
                            "aria-valuemax": "100",
                            style: "width:" + progressPercent() + "%;"
                        })
                    ]),

                    // Status text
                    m("p.text-muted.text-center.small",
                        state.isRunning ? "Running…" : "Paused"
                    ),

                    // Start/Pause and Reset buttons
                    m("div.btn-group.gap-2", { style: "margin-top: 10px;" }, [
                        m("button.btn[type=button]", {
                            class: state.isRunning ? "text-dark bg-warning bi-pause-fill me-1" : "text-light bg-success bi-play-fill me-1",
                            onclick: toggleTimer
                        }, state.isRunning ? "Pause" : "Start"),
                        m("button.btn.btn-danger[type=button]", { onclick: resetTimer },
                            [m("i.bi.bi-arrow-counterclockwise.me-1"), "Reset"]
                        )
                    ])
                ])
            );
        }
    };

    // COMPONENT — Reminder Section
    var ReminderSection = {
        view: function () {
            return m("div.col-12.col-md-6",
                m("section.card.h-100.p-3.shadow-sm.rounded-3", [
                    m("h2.fs-1.fw-bold.text-center", [m("i.bi.bi-bell.me-2"), "Reminders"]),

                    // Add-reminder form
                    m("form.row", {
                        onsubmit: function (e) {
                            e.preventDefault();
                            var text = state.newReminderText.trim();
                            var time = state.newReminderTime;
                            if (!text || !time) return;
                            // Push input reminder into array (id, text, time)
                            state.reminders.push({ id: uid(), text: text, time: time });
                            // Reset both inputs after adding
                            state.newReminderText = "";
                            state.newReminderTime = "";
                        }
                    }, [
                        m("label[for=remText]", "Reminder text"),
                        // Reminder Text
                        m("input#remText.form-control[type=text][required]", {
                            placeholder: "Reminder (e.g., Email Client)",
                            value: state.newReminderText,
                            oninput: function (e) { state.newReminderText = e.target.value; }
                        }),
                        m("label[for=remTime]", "Reminder time"),
                        // Reminder Time
                        m("input#remTime.form-control[type=time][required]", {
                            value: state.newReminderTime,
                            oninput: function (e) { state.newReminderTime = e.target.value; }
                        }),
                        // Add reminder
                        m("div.btn-group.w-25.m-2", [
                            m("button.btn.btn-primary[type=submit]", [m("i.bi.bi-plus-circle.me-1"), "Add"])
                        ])
                    ]),

                    // Hint when the list is empty
                    state.reminders.length === 0
                        ? m("p", { style: "color: var(--muted); margin: 10px 0 0;" },
                            "Add a reminder with a time.")
                        : null,

                    // Pass created Reminders to class function
                    m("ul.list-group.list-group-flush.mt-2",
                        state.reminders
                        // Copy array
                        .slice()
                        // Sort/compare times
                        .sort(function (a, b) {
                            var now = new Date();

                            // Help convert HH:MM into a number we can use
                            function minsUntil(timeStr) {
                                // Split into ["HH", "MM"]
                                var parts = timeStr.split(":");
                                // Make a copy of date so we have a date to compare
                                var target = new Date(now);
                                // Target -> Today's hour and minutes with reminder times so JavaScript can do the math
                                target.setHours(Number(parts[0]), Number(parts[1]), 0, 0);
                                // Result in milliseconds
                                return target - now;
                            }

                            // If negative -> a sooner, no swap
                            // If zero -> no swap
                            // If positive -> b is sooner than a, Swap!
                            return minsUntil(a.time) - minsUntil(b.time);
                        })
                        // Loop and render as list items
                        .map(function (rem) {
                            // Check if this reminder is past due
                            var parts = rem.time.split(":");
                            var now = new Date();
                            var target = new Date(now);
                            target.setHours(Number(parts[0]), Number(parts[1]), 0, 0);
                            var isPast = (target - now) < 0;

                            return m("li", {
                                key: rem.id,
                                class: "list-group-item d-flex align-items-center gap-2 " +
                                // Dynamic classes to notify user
                                reminderClass(rem.time)
                            }, [
                                m("span.badge.bg-secondary", formatDisplayTime(rem.time)),
                                // Add strikethrough and muted if past due
                                m("span.flex-grow-1" + (isPast ? ".text-decoration-line-through.text-muted" : ""), rem.text),
                                m("button.btn.btn-sm.btn-outline-danger[type=button]", {
                                    onclick: function () {
                                        state.reminders = state.reminders.filter(function (r) { return r.id !== rem.id; });
                                    }
                                }, "Delete", m("i.bi.bi-trash.mx-2"))
                            ]);
                        })
                    )
                ])
            );
        }
    };

    // COMPONENT — App
    var App = {

        oninit: function () {
                    resetTimer();
                    // Recheck reminder urgency every 30 seconds
                    state.reminderIntervalId = window.setInterval(function () {
                        m.redraw();
                    }, 30000);
                },

        view: function () {
            // App container 
            return m("div.container-fluid", [
                // Title/Future Navigation
                m("nav.navbar.px-3.py-2.mb-4",
                    m("div.container-fluid", [
                        m("span.navbar-brand.fw-bold.fs-5", [
                            m("i.bi.bi-check2-square.me-2"),
                            "Productivity Dashboard"
                       ]),
                        m("button.btn.btn-secondary.btn-sm", {onclick: toggleDarkMode}, [
                            m("i.bi", { class: state.darkMode ? "bi-sun-fill" : "bi-moon-fill"}),
                            " ",
                            state.darkMode ? "Light Mode" : "Dark Mode"
                         ])
                    ])
                ),
                // Modules Wrap
                m("div.row.g-3", [

                    //TO-DO LIST
                    m(TodoSection),

                    //POMODORO TIMER
                    m(TimerSection),

                    //REMINDERS
                    m(ReminderSection)
                ])
            ]); // end App Container
        }
    }

    // MOUNT
    m.mount(document.getElementById("app"), App);

})(); // end IIFE
