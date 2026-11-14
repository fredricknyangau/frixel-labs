---
slug: change-it-push-it-see-it
title: Change it, push it, see it
estimated_minutes: 25
outcomes:
  - Make a small change, commit it with a message that says why, and see it on the live page
  - Explain how a change travels from a file in your repository to a visitor's browser
  - Read the commit history and a diff to say what changed and when
prerequisites_text:
  - A live page from the previous lesson
requires: [your-first-live-page]
review_status: draft
competencies:
  - { slug: commit-and-explain, outcomes: [0, 1, 2] }
summary: |
  - A **commit** is a saved change with a message. A good message says **why**, not only what.
  - The path to the web: **edit → commit → push → the host publishes → the browser fetches**. A change is not live until every step has happened.
  - A **diff** shows what changed. Lines starting with `-` were removed and lines starting with `+` were added.
  - "Your branch is ahead of origin/main" means you committed but **did not push**, so the host has not seen it.
next_step: |
  Next: **How this course uses AI**. The two modes, and the log you keep from today.
quiz:
  pass_mark: 80
  shuffle: true
  questions:
    - type: single_choice
      prompt: Which commit message is most useful to someone reading the history in six months?
      options:
        - { text: "\"Say how I am learning, so visitors know the page is a work in progress\"", correct: true }
        - { text: "\"update\"", why: "It says nothing about what changed or why. The history fills up with identical, useless lines." }
        - { text: "\"changed index.html\"", why: "The diff already shows which file changed. The message should add the reason." }
      hint: "Which message tells you something the diff cannot?"
      explanation: The diff shows what changed. The message is the only place to record why. Lead with the change, then the reason.
      section: a-commit-is-an-explained-change
      outcomes: [0]
    - type: multiple_select
      prompt: You edit index.html on your laptop and the live page still shows the old text. Which steps might not have happened yet? Select all that apply.
      options:
        - { text: "You have not committed the change", correct: true }
        - { text: "You committed it but have not pushed it", correct: true }
        - { text: "The host has not finished publishing", correct: true }
        - { text: "The page needs a database first", why: "A static page has no database. Nothing in its path needs one." }
      hint: "Walk the path: edit, commit, push, publish, fetch. Which steps can stall?"
      explanation: Any step before the browser can be the one that has not happened. Check them in order. `git status` tells you about the first two.
      section: from-your-file-to-a-browser
      outcomes: [1]
    - type: debug_scenario
      prompt: |-
        You commit a change on your laptop, wait 10 minutes, and the live page has not changed. You run `git status`:

        ```text
        On branch main
        Your branch is ahead of 'origin/main' by 1 commit.
          (use "git push" to publish your local commits)
        ```

        What is the cause?
      options:
        - { text: "The commit exists only on your laptop. It was never pushed to the Git host", correct: true }
        - { text: "The host is broken", why: "The host cannot publish a commit it has never received." }
        - { text: "The commit message was too short", why: "Message length does not affect publishing." }
        - { text: "Your browser is caching the old page", why: "That can happen, but git status shows a more basic problem: the commit never left your machine." }
      hint: "Read the second line. Where does the commit exist?"
      explanation: '"Ahead by 1 commit" means your local branch has a commit the remote does not. Run `git push`, then wait for the host to publish.'
      section: worked-example-the-same-change-from-a-laptop
      outcomes: [1, 2]
    - type: explain_why
      prompt: In your own words, why is reading the diff before you commit a good habit, especially once an AI tool writes some of your changes?
      hint: "What could be in a change that you did not intend?"
      explanation: The diff is the exact change you are about to save and ship. Reading it catches changes you did not mean to make, which matters more when a tool wrote part of it. If you cannot explain a line in the diff, do not commit it yet.
      section: read-the-history
      outcomes: [2]
---
## A commit is an explained change

::: retrieval Think first
Six months from now, someone asks why your page changed in November. Where would you look?

---

In the commit history. Each commit records what changed, when, who changed it, and in the message, why. That is only useful if the messages are good.
:::

Every time you save a change to your repository, you make a **commit**: a snapshot of the change, a timestamp, the author and a **message**. The diff already records *what* changed, so the message should say *why*.

| Before | After | Why it's better |
|---|---|---|
| `update` | `Say how I am learning, so visitors know the page is a work in progress` | States the change and the reason |
| `fix` | `Fix heading cut off on narrow phones` | Says what was broken and where |

Edit your page now, in the browser: open `index.html`, choose **edit**, change your sentence, and commit with a message that says why.

## From your file to a browser

::: retrieval Think first
List the steps between you pressing "commit" and a visitor seeing your change. How many can you name?

---

At least four: the commit is saved in the repository, the host notices it and publishes the page, the published file is stored at the public address, and the visitor's browser fetches it. If you work on a laptop there is one more at the start: you push the commit to the Git host.
:::

```text
edit index.html → commit → (push, on a laptop) → host publishes → browser fetches https://…/my-first-page/
```

The **source** is the file in your repository. The **published page** is the copy the host serves. They are the same here, but later your source will be built into something else before it is served, so it helps to keep the two ideas apart now.

When the page does not change, walk the path from the left and find the first step that has not happened.

::: margin Browsers remember
Browsers keep copies of pages they have seen. If you are sure the change is published, reload, or check on another device.
:::

## Read the history

::: retrieval Think first
A line in a diff starts with `-`. Another starts with `+`. What do you think each means?

---

`-` is a line that was removed, `+` is a line that was added. A changed line shows up as one of each.
:::

Open your repository's **commit history**. Each entry shows the message, the author and the time. Open one to see its **diff**: the exact lines removed and added. Make this a habit. From module 04 you will read every AI-written diff before accepting it.

## Worked example: the same change from a laptop

*Run with Git 2.43 on Ubuntu. On a phone, the browser editor does the commit for you, and pushing is not a separate step.*

On a laptop you clone the repository, edit the file locally, then commit and push. After the edit, `git status` and `git diff` show what you are about to commit:

```text
$ git status
On branch main
Changes not staged for commit:
  (use "git add <file>..." to update what will be committed)
  (use "git restore <file>..." to discard changes in working directory)
	modified:   index.html

$ git diff
diff --git a/index.html b/index.html
index 558f679..6889233 100644
--- a/index.html
+++ b/index.html
@@ -1,2 +1,2 @@
 <h1>Wanjiru Kamau</h1>
-<p>I am learning to build software in Nakuru.</p>
+<p>I am learning to build software in Nakuru, one session at a time.</p>
```

Commit it, then look at the history:

```bash
git add index.html
git commit -m "Say how I am learning, so visitors know the page is a work in progress"
git log --oneline
```

```text
8f44826 Say how I am learning, so visitors know the page is a work in progress
2529146 Add first page
```

Now check whether the Git host has the commit:

```text
$ git status
On branch main
Your branch is ahead of 'origin/main' by 1 commit.
  (use "git push" to publish your local commits)
```

The commit is only on the laptop. Run `git push`. Only then can the host publish it.

## Try it

::: checkpoint Try it
Change one sentence on your page and commit it with a message that says why. Wait for it to publish, then check it on a second device. Open the commit's diff and, in your journal, explain the change in one sentence, as if to a reviewer.
:::

::: project milestone=development
In your capstone, every change is a small commit with a message that says why. Reviewers read the history as part of your defence.
:::
