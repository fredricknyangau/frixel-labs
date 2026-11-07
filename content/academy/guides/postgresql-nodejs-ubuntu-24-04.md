---
slug: postgresql-nodejs-ubuntu-24-04
title: "Setup guide: PostgreSQL and Node.js on Ubuntu 24.04 LTS"
summary: Install and verify PostgreSQL 16, Git and Node.js on Ubuntu 24.04 LTS, one checked step at a time.
owner: Fred
reviewer: pending
review_status: draft
last_verified: 2026-11-06
tested_versions: ["Ubuntu 24.04.5 LTS", "PostgreSQL 16.15", "Git 2.43.0", "Node.js v26.10.0", "npm 11.19.1"]
platforms:
  - { id: ubuntu-24-04, label: Ubuntu 24.04 LTS, verified: true, note: "Verified in a clean ubuntu:24.04 container. Steps that need sudo or systemctl on a full install were not run (see How this was verified)." }
  - { id: windows-wsl2, label: Windows 10/11 with WSL2, verified: false, note: "Not covered and not tested. No steps are offered." }
  - { id: macos, label: macOS, verified: false, note: "Not covered and not tested. No steps are offered." }
---
## 1. Who this guide is for

Learners starting the *PostgreSQL Foundations for Backend Engineers* pilot who want a local PostgreSQL 16 and Node.js on Ubuntu 24.04 LTS. The expected result: you can run `psql`, create a database and a table, and run `node --version`.

## 2. Supported operating systems

- **Ubuntu 24.04 LTS** (the only system this guide covers). Other releases, Windows/WSL2 and macOS are **not** covered and not tested.

## 3. Prerequisites

- A user account that can run `sudo` (needed only for installing packages and creating the Node.js directory).
- An internet connection and about 1 GB free disk space.
- No accounts or API keys are required. **Never paste real passwords, keys or tokens into the Academy.**

## 4. What will be installed

| Tool | Purpose | Version | Source |
|---|---|---|---|
| PostgreSQL server + client | The database you will practise on | 16 (Ubuntu 24.04 package) | Ubuntu archive (`apt`) |
| Git | Version control, used later in the capstone | 2.43 (Ubuntu package) | Ubuntu archive |
| Node.js + npm | Runtime for later course material (version from the repository's `.nvmrc`: 26) | v26.10.0 | nodejs.org official binary tarball |
| `curl`, `ca-certificates`, `xz-utils`, `libatomic1` | Download and unpack Node.js; `libatomic1` is a runtime library Node needs on a minimal system | Ubuntu packages | Ubuntu archive |

## 5. Steps

Run each command yourself and compare with the expected output. **Stop at the first step whose output differs** and read "Common failures".

### Step 1: Install the packages

Why: `apt` installs software from Ubuntu's signed archive.

```bash
sudo apt update
sudo apt install -y postgresql postgresql-client git curl ca-certificates xz-utils libatomic1
```

Check:

```bash
psql --version
git --version
```

Expected (patch numbers may be newer):

```text
psql (PostgreSQL) 16.15 (Ubuntu 16.15-0ubuntu0.24.04.1)
git version 2.43.0
```

### Step 2: Make sure the PostgreSQL server is running

Why: installing the package creates a cluster named `main`; it must be started.

```bash
pg_lsclusters
```

Expected, once running:

```text
Ver Cluster Port Status Owner    Data directory              Log file
16  main    5432 online postgres /var/lib/postgresql/16/main /var/log/postgresql/postgresql-16-main.log
```

If `Status` is `down`, start it. On a normal Ubuntu install the service starts by itself; to manage it use:

```bash
sudo systemctl enable --now postgresql
```

*(This `systemctl` command was not run during verification: see below. In the test container, which has no systemd, `pg_ctlcluster 16 main start` was used and the cluster came `online`.)*

### Step 3: Create a practice role and database

Why: you should not practise as the `postgres` superuser. This creates an ordinary role that owns one database. Choose your own password for the placeholder; it only protects a local practice database, but still never reuse a real password.

```bash
sudo -u postgres psql -c "CREATE ROLE learner LOGIN PASSWORD '<choose-a-local-password>'" -c "CREATE DATABASE academy OWNER learner"
```

Expected:

```text
CREATE ROLE
CREATE DATABASE
```

### Step 4: Connect as the new role

Why: this proves the server accepts TCP connections with a password.

```bash
psql -h 127.0.0.1 -U learner -d academy
```

Enter the password you chose. At the `academy=>` prompt, run:

```sql
SELECT version();
CREATE TABLE t (id integer PRIMARY KEY);
INSERT INTO t VALUES (1);
SELECT * FROM t;
```

Expected (the last statement):

```text
 id
----
  1
(1 row)
```

Leave with `\q`. You may drop the practice table with `DROP TABLE t;`.

### Step 5: Install Node.js (official binary tarball, checksum-verified)

Why: Ubuntu's own `nodejs` package is older than the version the course repository expects, and we avoid piping an unknown script into a shell. We download the official tarball and check its SHA-256 checksum before using it.

```bash
V=v26.10.0
cd /tmp
curl -fsSLO https://nodejs.org/dist/$V/node-$V-linux-x64.tar.xz
curl -fsSLO https://nodejs.org/dist/$V/SHASUMS256.txt
grep " node-$V-linux-x64.tar.xz\$" SHASUMS256.txt | sha256sum -c -
```

Expected, and **stop if it says anything but `OK`**:

```text
node-v26.10.0-linux-x64.tar.xz: OK
```

Unpack it (this step uses `sudo` because it writes to `/opt`; it only creates `/opt/node`):

```bash
sudo mkdir -p /opt/node
sudo tar -xJf /tmp/node-$V-linux-x64.tar.xz -C /opt/node --strip-components=1
echo 'export PATH=/opt/node/bin:$PATH' >> ~/.profile
export PATH=/opt/node/bin:$PATH
node --version
npm --version
```

Expected:

```text
v26.10.0
11.19.1
```

*(The `~/.profile` line changes your shell configuration, so it is shown separately and explained: it only adds Node.js to your command search path. Log out and in, or run the `export` line, for new terminals to see it.)*

## 6. Readiness checklist

- [ ] `psql --version` prints PostgreSQL 16.x
- [ ] `pg_lsclusters` shows `16 main ... online`
- [ ] You connected as `learner` to `academy` and ran `SELECT * FROM t;`
- [ ] `git --version` prints a version
- [ ] `node --version` prints `v26.10.0` and `npm --version` prints a version

Ticking these means you followed the guide, not that every later project will work on your machine.

## 7. Common failures

| Symptom | Likely cause | Safe recovery |
|---|---|---|
| `error while loading shared libraries: libatomic.so.1: cannot open shared object file` when running `node` | The `libatomic1` library is missing on a minimal system (**reproduced** in a clean Ubuntu 24.04 container) | `sudo apt install -y libatomic1`, then run `node --version` again |
| `psql: error: connection to server at "127.0.0.1", port 5432 failed: Connection refused` | The cluster is not running | Step 2: check `pg_lsclusters`, start the cluster |
| `FATAL: password authentication failed for user "learner"` | Wrong password, or the role was created with a different one | As `postgres`: `sudo -u postgres psql -c "ALTER ROLE learner PASSWORD '<new-local-password>'"` |
| `FATAL: Peer authentication failed` | You used a local socket (no `-h 127.0.0.1`) as a different OS user | Connect with `-h 127.0.0.1`, as in Step 4 |
| `sha256sum: WARNING: 1 computed checksum did NOT match` | The download is corrupted or tampered with | Delete the files in `/tmp`, download again; if it persists, do **not** use the file |
| Port 5432 already in use | Another PostgreSQL is running | `pg_lsclusters` and `ss -ltn` to see what listens; stop the other one or use a different port |

## 8. Cleanup / uninstall

Only if you want to remove everything this guide installed (this deletes your practice databases):

```bash
sudo apt remove --purge -y postgresql postgresql-16 postgresql-client postgresql-client-16
sudo rm -rf /opt/node
```

Then delete the `export PATH=/opt/node/bin:$PATH` line from `~/.profile`. Review the `rm -rf` target before you run it.

## 9. How this was verified

Honest scope, so reviewers know what is **not** proven:

- **Verified** by running the commands as `root` inside a clean `ubuntu:24.04` Docker container (24.04.5): Step 1 (install and version output), Step 2 using `pg_ctlcluster` (cluster went from `down` to `online`), Step 3 (equivalent via `su postgres -c`), Step 4 (TCP connection as `learner`, create/insert/select), and Step 5 (checksum `OK`, `node --version` v26.10.0, `npm --version` 11.19.1, after installing `libatomic1`). The missing-`libatomic1` failure was reproduced first.
- **Not verified:** any step using `sudo` or `systemctl` on a real (non-container) Ubuntu 24.04 install; the `~/.profile` edit; the uninstall commands; Ubuntu Desktop; hardware with other CPU architectures (the tarball is `x64`; arm64 needs the `linux-arm64` tarball and has not been tested).
- The checksum protects against corruption and a tampered download of the file, but it comes from the same website as the file. Verifying the GPG-signed `SHASUMS256.txt.sig`/`.asc` is the stronger step and was **not** run.
