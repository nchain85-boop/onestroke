# 一横 One Stroke: concept course site

An invented calligraphy school, built by Tidewright to show an online course from both sides, in Chinese and English. Not a real business. No money is taken, and everything a visitor writes stays in their own browser.

**Students** trace a free first character, enrol with a test payment, unlock eight lessons in order, get feedback on every stroke, and save a finished piece in their own handwriting. Anyone who can't trace can watch and practise on paper instead.
**The teacher** (`#teacher`) sees the class, looks at each student's writing, circles good characters and sees which lesson takes the most tries. Other students and their handwriting are simulated.

Plain HTML, CSS and JavaScript with no build step. Put the folder on any static host.

- `data.js`: lessons, prices, sample class and all wording
- `strokes.js`: stroke outlines and centre lines for the eight characters
- `ink.js`: the brush, and how a stroke is compared with the model
- `app.js`: pages, lessons, enrolment and the finished piece

The match score measures position, length and direction against the model. It is not a judgement of calligraphy.

## Licences
Stroke data comes from [hanzi-writer-data](https://github.com/chanind/hanzi-writer-data) and Make Me a Hanzi, under the Arphic Public License (`ARPHICPL.TXT`). LXGW WenKai, Newsreader and Public Sans are under the SIL Open Font License. `display-zh.woff2` holds only the characters used on the site, so rebuild it if you add Chinese headings.

## To turn it into a real course
Add student accounts and a server that stores their work, a payment provider, a login for the teacher's page, lesson videos, and terms and privacy pages. Then remove the three `CONCEPT MARKER` items and the sample class.
