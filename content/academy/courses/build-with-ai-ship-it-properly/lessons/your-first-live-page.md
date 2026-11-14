---
slug: your-first-live-page
title: Your first live page
estimated_minutes: 40
outcomes:
  - Create a public repository with an index.html file and publish it to a public HTTPS address
  - Check from a second device that the page loads and shows the version you published
prerequisites_text:
  - A Git host account with two-factor sign-in (previous lesson)
requires: [accounts-without-a-card]
review_status: draft
competencies:
  - { slug: deploy-a-static-page, outcomes: [0, 1] }
summary: |
  - A **static page** is a file the host sends to the browser exactly as it is. No server code runs.
  - The host looks for a file called **index.html** (lower case) at the top of the folder it publishes.
  - Publishing from a branch: **Settings → Pages → Deploy from a branch → main, /(root) → Save**. It can take up to 10 minutes.
  - It is not live until you have **checked it from another device**, and the page shows the text you just wrote.
next_step: |
  Next: **Change it, push it, see it**. Make a change, explain it, and watch it reach the web.
quiz:
  pass_mark: 80
  shuffle: true
  questions:
    - type: single_choice
      prompt: Your repository is private and your Git host account is on the free plan. The Pages settings will not let you publish. Why?
      options:
        - { text: "On the free plan, pages can only be published from public repositories", correct: true }
        - { text: "Pages only work after you add a payment card", why: "No card is needed. The limit here is the repository's visibility." }
        - { text: "The file must be called home.html", why: "The host looks for index.html, but that is not what blocks the setting here." }
      hint: "What does the stack card say about free accounts and repository visibility?"
      explanation: Free accounts can publish only from public repositories. Make the repository public. It holds nothing secret, and it never should.
      section: create-the-repository
      outcomes: [0]
    - type: true_false
      prompt: Once the settings page says your site is live, you have verified the deployment.
      answer: false
      feedback_true: "The settings page tells you a build finished. It does not show what a visitor sees. Open the address on another device and check your own text."
      hint: "What would a visitor see, on another phone, on another network?"
      explanation: Verifying means observing the result independently. Open the public address on a second device and check that it shows the sentence you wrote.
      section: check-it-from-another-device
      outcomes: [1]
    - type: debug_scenario
      prompt: |-
        A learner publishes from `main` and the root folder. Their repository contains one file:

        ```text
        Index.HTML
        ```

        The public address shows "404: File not found". What is the most likely cause?
      options:
        - { text: "The file name must be exactly index.html, in lower case", correct: true }
        - { text: "Pages needs at least ten files", why: "One file is enough, if it has the right name." }
        - { text: "404 means the learner's internet is down", why: "A 404 comes from the host. The connection worked, but the host found no page to send." }
        - { text: "The HTML inside the file has a typo", why: "A typo would still be served. A 404 means the host did not find an entry file at all." }
      hint: "Which file does the host look for, and is the name case-sensitive?"
      explanation: The host looks for `index.html` and the name is case-sensitive. Rename the file to `index.html` and wait for the next publish.
      section: if-it-does-not-appear
      outcomes: [0]
    - type: explain_why
      prompt: In your own words, why do we check the page from a second device, using mobile data rather than the same Wi-Fi?
      hint: "What might your own browser be remembering?"
      explanation: Your own browser may show a cached copy or be signed in. A second device on a different network sees what any visitor sees, so it is an independent check.
      section: check-it-from-another-device
      outcomes: [1]
---
## What a static page is

::: retrieval Think first
When you open a web address, something on the other end sends your browser a file. For the simplest kind of site, what do you think that file is?

---

Often just an HTML file stored on the host, sent exactly as it was written. No program runs to create it. That is a static page.
:::

A **static page** is a file the host sends to the browser exactly as stored. There is no server code, no database and nothing to install. That is why it is the right first win: if something goes wrong, there are only a few places to look.

::: definition Deploy
To **deploy** is to take what is in your repository and make it available where users can reach it. Here, the host copies your file to a public address.
:::

## Create the repository

::: retrieval Think first
Should a repository for a public web page ever contain a password or a key?

---

No. Everything in a public repository is readable by anyone, including its full history. This one holds only the page.
:::

These steps work in a phone's browser and on a laptop. Menu names can move. If yours look different, look for the same words nearby.

1. On your Git host, create a **new repository**. Name it `my-first-page`. Set it to **Public**.
2. Choose **Add a file → Create new file**. Name it exactly `index.html`, all lower case.
3. Paste the page below, then change the name and the sentence to your own.

```text
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Wanjiru Kamau</title>
  </head>
  <body>
    <h1>Wanjiru Kamau</h1>
    <p>I am learning to build software in Nakuru.</p>
  </body>
</html>
```

4. Commit the file with the message `Add first page`.

Read the page before you move on. The `viewport` line tells phones to use the screen's real width instead of shrinking the page. The `title` is the text on the browser tab. The `h1` is the main heading. You wrote every line that ships, and you can explain each one.

::: margin No AI yet
This first page is short on purpose, so you can read and explain all of it. From module 01 an AI assistant drafts more. The habit of explaining every line starts here.
:::

## Publish it

::: retrieval Think first
The host needs to know two things before it can publish your page. What are they?

---

Which branch to publish (`main`) and which folder in it (the top level, `/(root)`).
:::

1. In the repository, open **Settings**. On a phone it may be inside a menu.
2. In the sidebar, open **Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Choose the branch **main** and the folder **/(root)**, then **Save**.
5. Wait. Publishing can take up to 10 minutes. When it is ready, the Pages settings show the address and a **Visit site** button.

Your address will look like `https://<your-username>.github.io/my-first-page/`. It starts with `https://`, so the connection is encrypted.

## Check it from another device

::: retrieval Think first
You open your new page on your own phone and it looks right. Is that enough?

---

Not quite. Your phone may show a remembered copy or be signed in. Someone else's device on another network shows what any visitor sees.
:::

Open the address on a **second device**, ideally on mobile data rather than the same Wi-Fi. Ask a friend if you need to. Check two things:

1. The page loads, and the address starts with `https://`.
2. It shows **your** sentence, the version you just committed, not the sample.

Write the address in your journal. That is your milestone 00 artefact.

## If it does not appear

::: retrieval Think first
A page shows "404". Did your request reach the host?

---

Yes. A 404 is the host answering "I have nothing at that address". The connection worked, so look at the file name, the branch and the folder.
:::

| What you see | Likely cause | Fix |
|---|---|---|
| 404 right after saving | Still publishing | Wait up to 10 minutes, then reload |
| 404 after 10 minutes | File not named exactly `index.html`, or not at the top level | Rename or move it, then commit |
| Pages setting greyed out | Repository is private | Make the repository public |
| Old text | Your browser is showing a cached copy | Reload, or open it on another device |

## Try it

::: checkpoint Try it
Publish your page and open it on a second device. In your journal, write the public address and one sentence about anything that went wrong and how you fixed it. "Nothing went wrong" is a fine answer.
:::

::: project milestone=release
Your capstone ends with a deployed app. This page is the smallest possible version of that: a release you can show someone.
:::

## Sources

::: retrieval Think first
Where should you look when the steps on screen no longer match a lesson?

---

The host's own documentation. It changes when the product changes. A lesson can lag behind.
:::

- GitHub Docs, *Creating a GitHub Pages site* and *Configuring a publishing source for your GitHub Pages site* (checked 14 November 2026).
