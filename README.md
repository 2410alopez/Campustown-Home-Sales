# Home sale prices in college towns

[Open the interactive report](https://2410alopez.github.io/Campustown-Home-Sales/)

How much do buyers pay near a university, and how much does a typical price hide? Compare 18 cities around 11 campuses using 35,442 completed sales.

- **Q1–Q6** compare city prices and rankings, annual changes, time to contract and property tax burden.
- **Q7–Q10** let you change bedroom count, price limits, city, year and campus. Try a single price by entering the same amount in both boxes.
- **Explore** lets you select a campus on the map, narrow the search by distance or basement reporting, sort the results and compare two areas. Copy the view link to return to those settings.
- **Insights and methods** explain the Athens outlier, the analysis process and which records count.

## How it works

I built this with OpenAI Codex, extending my original median-price chart and table. Plain JavaScript reads the [CSV](data/college_town_home_sales.csv) in the browser. GitHub Actions publishes the static HTML, CSS, SVG and JavaScript to GitHub Pages. The calculations were checked independently using the SQLite copy.

The study includes 35,371 sales priced from $10,000 through $5 million. Q2, the first Q3 ranking and Q9 retain all prices. The explorer is independent of the questions.

## Sources

[College-town home sales, version 1.0 (2026)](docs/data_description_sheet.md), University of Illinois-Deloitte Foundation Center for Business Emerging Technologies, collected March 2026. The map uses simplified [US Atlas](https://github.com/topojson/us-atlas) state boundaries and median coordinates from the sales. Typography uses DM Sans from Google Fonts.
