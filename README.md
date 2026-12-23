![Banner](images/banner.png)

![Python](https://img.shields.io/badge/language-Python-blue)
![JavaScript](https://img.shields.io/badge/language-JavaScript-yellow)
![React](https://img.shields.io/badge/frontend-React-61DAFB)

# Cibus Optimizer 🎁

🛒 Web app that turns your leftover Cibus balance into store gift cards, wasting as little money as possible.

🌐 [Visit the Live Site](https://cibus-optimizer.netlify.app/)

## Table of Contents

1. [About](#about)
2. [Features](#features)
3. [Requirements](#requirements)
4. [Installation](#installation)
5. [Usage](#usage)

---

## About

**Cibus Optimizer** 🎁 is built for anyone who gets a monthly Cibus food budget and watches part of it disappear at the end of the month. One way to use the leftover is to buy store gift cards. Each store only sells cards in **fixed values**, though (for example ₪15, ₪30, ₪50, ₪100, ₪200), and the values differ from store to store. With ₪245 left, which cards should you buy?

The app answers that in one tap: **pick a store**, **enter what's left**, and get the **exact cards to buy**. It also shows how much of the balance is used and how much is wasted. When several combinations waste the same amount, it picks the one with the **fewest cards**.

Under the hood this is a small **integer linear program**, solved with PuLP and CBC:

- **Variables:** `n_c ≥ 0`, an integer: how many cards of value `c` to buy
- **Constraint:** `Σ c·n_c ≤ B`, where B is the leftover balance
- **Objective (maximize):** `Σ c·n_c − (1/M)·Σ n_c`, with `M = ⌊B / smallest card⌋ + 1`, so using one more shekel always beats saving a card

The whole site is in Hebrew (right to left), styled in Cibus-like colours.

---

## Features

- **7 supported stores:** BE (Shufersal Pharm), Victory, Nitzat HaDuvdevan, Yummy, Shefa Birkat Hashem, Shufersal and King Store, each with its real gift-card values
- **Optimal answer:** the backend guarantees the least waste first and the fewest cards second. It was checked against an exact dynamic-programming solver for every store and every amount from ₪1 to ₪10,000 (70,000 cases)
- **Fast solving:** gcd scaling and dominance bounds keep even the hardest amounts under a second, and an exact DP fallback answers if the solver ever hits its 5-second limit
- **Clear result:** gift-card visuals with ×count badges, plus how much is used, how much is wasted (green when it's ₪0) and the number of cards
- **Below-minimum state:** a separate amber warning when the balance is smaller than the store's cheapest card
- **Input validation:** inline Hebrew errors for empty, negative, non-numeric or too-large amounts (up to ₪10,000). Decimals work with a dot or a comma
- **Cold-start friendly:** the store list is built into the page, so it shows instantly even while the free backend sleeps. The page wakes the backend on load and shows a "waking up" message if a calculation waits more than 3 seconds
- **One screen, no scrolling:** fits on a phone or a laptop screen, with a reset button
- **Tested:** 384 backend tests (pytest) and 178 browser tests (Playwright)

---

## Requirements

To use **Cibus Optimizer**, you only need a web browser. Open the [live site](https://cibus-optimizer.netlify.app/) on your phone or computer.

To run it locally you need:

- **Python 3.13+:** for the Flask backend and the PuLP solver
- **Node.js 22.12+:** for the React frontend (Vite)
- **Git:** to clone the repository

---

## Installation

Follow these steps to run the project locally:

### 1. Clone the repository
```bash
git clone https://github.com/Amit-Bruhim/Cibus-Optimizer.git
```

### 2. Navigate into the project folder
```bash
cd Cibus-Optimizer
```

### 3. Run the backend
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python app.py
```
The API runs on `http://localhost:5001`. On macOS or Linux, activate the venv with `source .venv/bin/activate`.

### 4. Run the frontend (in a second terminal)
```bash
cd frontend
npm install
npm run dev
```
Then open `http://localhost:5173`.

### 5. Run the tests (optional)
```bash
cd backend
python -m pytest -q
```
```bash
cd e2e
npm install
npm test
```
The browser tests need both servers running.

---

## Usage

### Home screen

When you open the site, you see the two steps: **באיזו חנות?** (which store?) and **כמה נשאר בסיבוס?** (how much is left?). The right side, or the bottom on a phone, is where your result appears.

<img src="images/usage_home.png" alt="Home screen with the store picker and amount field" width="300">

### Get your cards

1. **Pick a store:** tap one of the 7 store tiles. The selected tile gets a check mark.
2. **Enter your balance:** type the amount left in your Cibus, for example `53` or `53.5`.
3. **Press חשב:** the result shows which gift cards to buy and how many of each. Below the cards you see how much is used (**נוצל**), how much is wasted (**בוזבז**) and the number of cards.

<img src="images/usage_result.png" alt="Result for Shufersal with ₪53: one ₪50 card, ₪3 wasted" width="300">

On a computer, the result appears next to the form. Here, ₪245 at Victory is used in full with 3 cards and **₪0 wasted**:

![Desktop result for Victory with ₪245](images/usage_desktop.png)

### Balance below the cheapest card

If your balance is smaller than the cheapest card the store sells, you get a separate amber warning instead of cards. It tells you the smallest card value and how much is left over.

<img src="images/usage_below_minimum.png" alt="Below-minimum warning for Yummy with ₪35" width="300">

### Invalid amounts

Empty, negative, non-numeric or too-large amounts (over ₪10,000) show a red error under the field, and nothing is sent to the server. Press **איפוס** (reset) at any time to start over.

<img src="images/usage_error.png" alt="Error for a negative amount" width="300">
