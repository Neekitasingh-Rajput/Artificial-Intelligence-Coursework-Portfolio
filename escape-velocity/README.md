# Escape Velocity

An interactive Artificial Intelligence quiz game built as a rocket launch. Answer questions on the core topics of Units I and II, assemble your rocket one part per correct answer, and launch it to orbit. Fall short and the launch fails on the pad.

### Live demo: https://escape-velocity.onrender.com

Graded project for the Artificial Intelligence course (DSC401-6) at CHRIST (Deemed to be University).

---

## What it is

Instead of a plain question form, the quiz is framed as a rocket launch. A rocket sits beside the questions and builds up as you answer correctly, with a small weld spark as each part locks in. A countdown times every question, two lifelines help you out, and the final launch succeeds or fails based on how many answers were correct. It runs entirely in the browser with no installation and no build step.

## Features

- 55 original questions covering every Unit I and II topic
- Seven question formats: MCQ, True/False, Assertion and Reason, Fill in the Blank, Match the Following, Scenario, and Problem
- Questions and options are shuffled every run, and a run never repeats the previous set
- Difficulty (Easy, Medium, Hard, Mixed), length (10, 20, or all 55), and countdown options
- A rocket that assembles one part per correct answer, then launches or fails at a 60 percent threshold
- Per question timer with a speed bonus, live score and streak
- Two lifelines: Ground Control (a hint) and Jettison (a fifty fifty)
- Immediate feedback with a full explanation on every question
- Results screen with a topic wise breakdown and a local leaderboard
- A built in Answer Key with every question, answer, and explanation

## Topics covered

Foundations and history of AI, the Turing Test, rational agents and good behaviour, agents and environments, the nature of environments, agent types, problems and problem spaces, state space search, production systems, problem characteristics, issues in search design, BFS, DFS, iterative deepening, hill climbing, heuristic search, best first search and A*, constraint satisfaction problems, and means end analysis.

## Tech stack

Plain HTML, CSS, and vanilla JavaScript. No framework and no build step. The rocket and all icons are inline SVG, the animations are pure CSS, and the leaderboard is stored in the browser with localStorage.

## Run it locally

Open `index.html` in any modern browser.

Or serve it (closer to production):

```bash
python -m http.server 8000
```

Then open http://localhost:8000

## Project structure

```
escape-velocity/
├── index.html        # all screens
├── css/
│   └── styles.css    # theme, layout, and animations
├── js/
│   ├── questions.js  # the 55 question bank and config
│   └── app.js        # game logic: timer, scoring, rocket, launch
├── assets/
│   └── favicon.svg
└── firebase.json
```

## Author

Neekitasingh Rajput, Roll No. 2441339

BSc Data Science and Mathematics, CHRIST (Deemed to be University)