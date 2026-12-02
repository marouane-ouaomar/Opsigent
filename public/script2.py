
import os
import sys
import json
import time
import math
import random
import hashlib
import secrets
import platform
import datetime
import urllib.request
import urllib.error
import socket
import threading
import statistics
import string
import getpass
import textwrap
from pathlib import Path

# ============================================================
#                     NEXUS OS
#             THE ULTIMATE PYTHON TERMINAL
# ============================================================

VERSION = "7.0.0"
APP_NAME = "NEXUS OS"
DATA_DIR = Path.home() / ".nexus_os"
USER_FILE = DATA_DIR / "users.json"
NOTES_FILE = DATA_DIR / "notes.json"
TASKS_FILE = DATA_DIR / "tasks.json"
LOG_FILE = DATA_DIR / "system.log"
VAULT_FILE = DATA_DIR / "vault.json"

DATA_DIR.mkdir(exist_ok=True)

# -------------------- COLORS -------------------------------

class C:
    RESET = "\033[0m"
    GREEN = "\033[92m"
    RED = "\033[91m"
    CYAN = "\033[96m"
    BLUE = "\033[94m"
    YELLOW = "\033[93m"
    PURPLE = "\033[95m"
    WHITE = "\033[97m"
    GRAY = "\033[90m"
    BOLD = "\033[1m"

def color(text, code):
    return f"{code}{text}{C.RESET}"

def clear():
    os.system("cls" if os.name == "nt" else "clear")

def pause():
    input(color("\n[ ENTER TO CONTINUE ] ", C.GRAY))

def line():
    print(color("─" * 65, C.CYAN))

def banner():
    print(color(r"""
 _   _ _____  __  __ _   _ ____
| \ | | ____| \ \/ / | | / ___|
|  \| |  _|    \  /| | | \___ \
| |\  | |___   /  \| |_| |___) |
|_| \_|_____| /_/\_\\___/|____/

          N E X U S   O S
    THE FUTURE IS IN YOUR TERMINAL
""", C.CYAN))
    print(color(f"                  VERSION {VERSION}", C.PURPLE))

# -------------------- STORAGE -------------------------------

def load_json(path, default):
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError, OSError):
        return default

def save_json(path, data):
    temp = path.with_suffix(".tmp")
    with open(temp, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=4)
    temp.replace(path)

def log(message):
    timestamp = datetime.datetime.now().isoformat()
    with open(LOG_FILE, "a", encoding="utf-8") as f:
        f.write(f"[{timestamp}] {message}\n")

# -------------------- ANIMATIONS ----------------------------

def loading(message="LOADING", duration=1.5):
    print(color(message, C.CYAN), end=" ")
    frames = ["|", "/", "-", "\\"]
    end = time.time() + duration

    while time.time() < end:
        for frame in frames:
            print(color(frame, C.GREEN), end="\r")
            time.sleep(0.08)

    print(color("[ COMPLETE ]", C.GREEN))

def typewriter(text, speed=0.015):
    for char in text:
        print(char, end="", flush=True)
        time.sleep(speed)
    print()

def progress_bar(percent):
    width = 35
    filled = int(width * percent / 100)
    bar = "█" * filled + "░" * (width - filled)
    print(f"\r[{color(bar, C.GREEN)}] {percent:3d}%", end="")
    if percent == 100:
        print()

# -------------------- AUTHENTICATION -----------------------

def hash_password(password, salt=None):
    salt = salt or secrets.token_hex(16)
    hashed = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode(),
        salt.encode(),
        200000
    ).hex()
    return {"salt": salt, "hash": hashed}

def register():
    clear()
    banner()
    print(color("CREATE ACCOUNT", C.YELLOW))
    line()

    users = load_json(USER_FILE, {})

    username = input("Username: ").strip()

    if not username or len(username) > 30:
        print(color("Invalid username.", C.RED))
        pause()
        return

    if username in users:
        print(color("Username already exists.", C.RED))
        pause()
        return

    password = getpass.getpass("Password: ")

    if len(password) < 6:
        print(color("Password must have at least 6 characters.", C.RED))
        pause()
        return

    confirm = getpass.getpass("Confirm password: ")

    if password != confirm:
        print(color("Passwords do not match.", C.RED))
        pause()
        return

    users[username] = {
        "credentials": hash_password(password),
        "created": datetime.datetime.now().isoformat(),
        "level": "USER"
    }

    save_json(USER_FILE, users)
    log(f"Account created: {username}")

    print(color("\nACCOUNT CREATED SUCCESSFULLY!", C.GREEN))
    pause()

def authenticate():
    users = load_json(USER_FILE, {})

    for attempt in range(3):
        username = input("Username: ").strip()
        password = getpass.getpass("Password: ")

        user = users.get(username)

        if user:
            credentials = user["credentials"]
            candidate = hash_password(password, credentials["salt"])

            if secrets.compare_digest(
                candidate["hash"],
                credentials["hash"]
            ):
                log(f"Successful login: {username}")
                return username

        print(color("INVALID CREDENTIALS.", C.RED))

    return None

# -------------------- DASHBOARD -----------------------------

def dashboard(username):
    clear()
    banner()
    line()

    print(color(f" WELCOME BACK, {username.upper()}", C.GREEN))
    print(" Date:", datetime.datetime.now().strftime("%A, %d %B %Y"))
    print(" Time:", datetime.datetime.now().strftime("%H:%M:%S"))
    print(" OS:", platform.system(), platform.release())
    print(" Python:", platform.python_version())
    line()

    print(color(" [1] SYSTEM INFORMATION", C.CYAN))
    print(color(" [2] CALCULATOR", C.CYAN))
    print(color(" [3] PASSWORD GENERATOR", C.CYAN))
    print(color(" [4] NOTES MANAGER", C.CYAN))
    print(color(" [5] TASK MANAGER", C.CYAN))
    print(color(" [6] MINI GAMES", C.CYAN))
    print(color(" [7] NETWORK TOOLS", C.CYAN))
    print(color(" [8] FILE MANAGER", C.CYAN))
    print(color(" [9] TEXT ENCRYPTION", C.CYAN))
    print(color(" [10] STATISTICS", C.CYAN))
    print(color(" [11] CHATBOT", C.CYAN))
    print(color(" [12] SYSTEM LOGS", C.CYAN))
    print(color(" [13] SECRET RANDOM GENERATOR", C.CYAN))
    print(color(" [14] SETTINGS", C.CYAN))
    print(color(" [0] EXIT", C.RED))
    line()

# -------------------- SYSTEM INFO ---------------------------

def system_info():
    clear()
    banner()
    print(color("SYSTEM INFORMATION", C.YELLOW))
    line()

    info = {
        "Operating System": platform.system(),
        "OS Version": platform.version(),
        "Machine": platform.machine(),
        "Processor": platform.processor(),
        "Hostname": socket.gethostname(),
        "Python Version": platform.python_version(),
        "Architecture": platform.architecture()[0],
        "Current Directory": os.getcwd(),
        "CPU Count": os.cpu_count(),
        "Current User": getpass.getuser()
    }

    for key, value in info.items():
        print(f"{color(key, C.CYAN):35} {value}")

    line()
    pause()

# -------------------- CALCULATOR -----------------------------

def calculator():
    clear()
    banner()
    print(color("SCIENTIFIC CALCULATOR", C.YELLOW))
    print("Type 'exit' to return.")
    line()

    allowed = {
        "sqrt": math.sqrt,
        "sin": math.sin,
        "cos": math.cos,
        "tan": math.tan,
        "log": math.log,
        "log10": math.log10,
        "factorial": math.factorial,
        "floor": math.floor,
        "ceil": math.ceil,
        "abs": abs,
        "round": round,
        "pi": math.pi,
        "e": math.e,
        "pow": pow
    }

    while True:
        expression = input(color("CALC >>> ", C.GREEN)).strip()

        if expression.lower() == "exit":
            break

        try:
            result = eval(
                expression,
                {"__builtins__": {}},
                allowed
            )
            print(color(f"RESULT: {result}", C.CYAN))
        except Exception as error:
            print(color(f"ERROR: {error}", C.RED))

# -------------------- PASSWORD GENERATOR --------------------

def password_generator():
    clear()
    banner()
    print(color("SECURE PASSWORD GENERATOR", C.YELLOW))
    line()

    try:
        length = int(input("Password length (8-128): "))

        if not 8 <= length <= 128:
            raise ValueError

        alphabet = (
            string.ascii_letters
            + string.digits
            + "!@#$%^&*()-_=+"
        )

        password = "".join(
            secrets.choice(alphabet)
            for _ in range(length)
        )

        print(color("\nGENERATED PASSWORD:", C.GREEN))
        print(color(password, C.CYAN))
        print("Length:", len(password))

    except ValueError:
        print(color("Invalid length.", C.RED))

    pause()

# -------------------- NOTES MANAGER -------------------------

def notes_manager(username):
    while True:
        clear()
        banner()
        print(color("NOTES MANAGER", C.YELLOW))
        line()

        notes = load_json(NOTES_FILE, {})
        user_notes = notes.get(username, [])

        print("[1] Add note")
        print("[2] View notes")
        print("[3] Delete note")
        print("[0] Back")

        choice = input("\nChoice: ")

        if choice == "1":
            title = input("Title: ")
            content = input("Content: ")

            user_notes.append({
                "title": title,
                "content": content,
                "date": datetime.datetime.now().isoformat()
            })

            notes[username] = user_notes
            save_json(NOTES_FILE, notes)

            print(color("NOTE SAVED!", C.GREEN))
            pause()

        elif choice == "2":
            for i, note in enumerate(user_notes, 1):
                print(f"\n{i}. {note['title']}")
                print(note["content"])
                print(color(note["date"], C.GRAY))

            pause()

        elif choice == "3":
            for i, note in enumerate(user_notes, 1):
                print(i, note["title"])

            try:
                index = int(input("Delete note number: ")) - 1

                if 0 <= index < len(user_notes):
                    user_notes.pop(index)
                    notes[username] = user_notes
                    save_json(NOTES_FILE, notes)
                    print(color("Deleted.", C.GREEN))
                else:
                    print(color("Invalid note.", C.RED))

            except ValueError:
                print("Invalid input.")

            pause()

        elif choice == "0":
            break

# -------------------- TASK MANAGER --------------------------

def task_manager(username):
    while True:
        clear()
        banner()
        print(color("TASK MANAGER", C.YELLOW))
        line()

        tasks = load_json(TASKS_FILE, {})
        user_tasks = tasks.get(username, [])

        print("[1] Add task")
        print("[2] List tasks")
        print("[3] Complete task")
        print("[4] Delete task")
        print("[0] Back")

        choice = input("\nChoice: ")

        if choice == "1":
            name = input("Task name: ")

            user_tasks.append({
                "name": name,
                "completed": False,
                "created": datetime.datetime.now().isoformat()
            })

            tasks[username] = user_tasks
            save_json(TASKS_FILE, tasks)
            print(color("TASK ADDED!", C.GREEN))
            pause()

        elif choice == "2":
            for i, task in enumerate(user_tasks, 1):
                status = "DONE" if task["completed"] else "PENDING"
                print(f"{i}. {task['name']} [{status}]")

            pause()

        elif choice == "3":
            try:
                index = int(input("Task number: ")) - 1

                if 0 <= index < len(user_tasks):
                    user_tasks[index]["completed"] = True
                    tasks[username] = user_tasks
                    save_json(TASKS_FILE, tasks)
                    print(color("TASK COMPLETED!", C.GREEN))
                else:
                    print("Invalid task.")

            except ValueError:
                print("Invalid input.")

            pause()

        elif choice == "4":
            try:
                index = int(input("Task number: ")) - 1

                if 0 <= index < len(user_tasks):
                    user_tasks.pop(index)
                    tasks[username] = user_tasks
                    save_json(TASKS_FILE, tasks)
                    print("Task deleted.")
                else:
                    print("Invalid task.")

            except ValueError:
                print("Invalid input.")

            pause()

        elif choice == "0":
            break

# -------------------- MINI GAMES ----------------------------

def guessing_game():
    number = random.randint(1, 100)
    attempts = 0

    print("Guess the secret number between 1 and 100!")

    while True:
        try:
            guess = int(input("Your guess: "))
            attempts += 1

            if guess < number:
                print(color("TOO LOW!", C.BLUE))
            elif guess > number:
                print(color("TOO HIGH!", C.RED))
            else:
                print(color("YOU WON!", C.GREEN))
                print("Attempts:", attempts)
                break

        except ValueError:
            print("Enter a number.")

def rock_paper_scissors():
    choices = ["rock", "paper", "scissors"]
    player_score = 0
    computer_score = 0

    for _ in range(5):
        player = input("Rock, paper, scissors: ").lower()

        if player not in choices:
            print("Invalid choice.")
            continue

        computer = random.choice(choices)

        print("Computer:", computer)

        if player == computer:
            print("DRAW!")
        elif (
            (player == "rock" and computer == "scissors")
            or (player == "paper" and computer == "rock")
            or (player == "scissors" and computer == "paper")
        ):
            player_score += 1
            print(color("YOU WIN!", C.GREEN))
        else:
            computer_score += 1
            print(color("COMPUTER WINS!", C.RED))

    print("FINAL SCORE:", player_score, "-", computer_score)

def quiz_game():
    questions = [
        ("What is the capital of Japan?", "tokyo"),
        ("How many bits are in a byte?", "8"),
        ("What language is this program written in?", "python"),
        ("What is 12 * 12?", "144"),
        ("What planet is known as the Red Planet?", "mars"),
        ("What is the largest ocean?", "pacific"),
        ("What does CPU stand for?", "central processing unit")
    ]

    random.shuffle(questions)
    score = 0

    for question, answer in questions:
        print("\n", question)
        user = input("Answer: ").strip().lower()

        if user == answer:
            print(color("CORRECT!", C.GREEN))
            score += 1
        else:
            print(color("WRONG!", C.RED))
            print("Answer:", answer)

    print(f"\nYOUR SCORE: {score}/{len(questions)}")

def games():
    while True:
        clear()
        banner()
        print(color("NEXUS ARCADE", C.YELLOW))
        line()

        print("[1] Number guessing")
        print("[2] Rock Paper Scissors")
        print("[3] Knowledge quiz")
        print("[0] Back")

        choice = input("\nChoice: ")

        if choice == "1":
            guessing_game()
            pause()
        elif choice == "2":
            rock_paper_scissors()
            pause()
        elif choice == "3":
            quiz_game()
            pause()
        elif choice == "0":
            break

# -------------------- NETWORK TOOLS -------------------------

def network_tools():
    while True:
        clear()
        banner()
        print(color("NETWORK TOOLS", C.YELLOW))
        line()

        print("[1] Check website response")
        print("[2] DNS lookup")
        print("[3] Check TCP port")
        print("[0] Back")

        choice = input("\nChoice: ")

        if choice == "1":
            url = input("Website URL: ").strip()

            if not url.startswith(("http://", "https://")):
                url = "https://" + url

            try:
                request = urllib.request.Request(
                    url,
                    headers={"User-Agent": "NEXUS-OS/7.0"}
                )

                start = time.time()

                with urllib.request.urlopen(
                    request,
                    timeout=8
                ) as response:
                    elapsed = (time.time() - start) * 1000

                    print(color("WEBSITE RESPONDED!", C.GREEN))
                    print("Status:", response.status)
                    print("Response time:", round(elapsed, 2), "ms")

            except Exception as error:
                print(color(f"Request failed: {error}", C.RED))

            pause()

        elif choice == "2":
            host = input("Hostname: ").strip()

            try:
                result = socket.gethostbyname_ex(host)
                print("Hostname:", result[0])
                print("Aliases:", result[1])
                print("IP addresses:", result[2])
            except socket.gaierror:
                print(color("DNS lookup failed.", C.RED))

            pause()

        elif choice == "3":
            host = input("Host: ").strip()

            try:
                port = int(input("Port: "))

                if not 1 <= port <= 65535:
                    raise ValueError

                with socket.create_connection(
                    (host, port),
                    timeout=3
                ):
                    print(color("PORT OPEN!", C.GREEN))

            except Exception as error:
                print(color(f"Connection failed: {error}", C.RED))

            pause()

        elif choice == "0":
            break

# -------------------- FILE MANAGER --------------------------

def file_manager():
    current = Path.cwd()

    while True:
        clear()
        banner()
        print(color("FILE MANAGER", C.YELLOW))
        line()
        print("Current directory:", current)

        try:
            for item in current.iterdir():
                kind = "DIR " if item.is_dir() else "FILE"
                print(f"[{kind}] {item.name}")
        except PermissionError:
            print(color("Permission denied.", C.RED))

        line()
        print("[1] Change directory")
        print("[2] Read text file")
        print("[3] Create text file")
        print("[4] Create directory")
        print("[5] Back")

        choice = input("\nChoice: ")

        if choice == "1":
            name = input("Directory (.. for parent): ")

            target = (current / name).resolve()

            if target.is_dir():
                current = target
            else:
                print("Directory does not exist.")
                pause()

        elif choice == "2":
            name = input("File name: ")
            target = current / name

            try:
                if target.is_file() and target.stat().st_size < 1_000_000:
                    print(target.read_text(encoding="utf-8"))
                else:
                    print("File unavailable or too large.")
            except Exception as error:
                print(error)

            pause()

        elif choice == "3":
            name = input("New file name: ")
            content = input("Content: ")

            try:
                target = (current / name).resolve()

                if target.parent != current.resolve():
                    raise ValueError("Only current-directory files allowed.")

                if target.exists():
                    raise FileExistsError("File already exists.")

                target.write_text(content, encoding="utf-8")
                print(color("FILE CREATED!", C.GREEN))

            except Exception as error:
                print(color(str(error), C.RED))

            pause()

        elif choice == "4":
            name = input("Directory name: ")

            try:
                (current / name).mkdir()
                print(color("DIRECTORY CREATED!", C.GREEN))
            except Exception as error:
                print(error)

            pause()

        elif choice == "5":
            break

# -------------------- TEXT ENCRYPTION -----------------------

def xor_cipher(data, password):
    key = hashlib.sha256(password.encode()).digest()

    return bytes(
        byte ^ key[i % len(key)]
        for i, byte in enumerate(data)
    )

def encryption_tool():
    clear()
    banner()
    print(color("TEXT ENCRYPTION VAULT", C.YELLOW))
    line()

    print("[1] Encrypt")
    print("[2] Decrypt")
    choice = input("Choice: ")

    if choice not in ("1", "2"):
        return

    text = input("Text: ")
    password = getpass.getpass("Encryption password: ")

    if not password:
        print("Password cannot be empty.")
        pause()
        return

    if choice == "1":
        encrypted = xor_cipher(text.encode(), password)
        print(color("ENCRYPTED DATA:", C.GREEN))
        print(encrypted.hex())

    else:
        try:
            encrypted = bytes.fromhex(text)
            decrypted = xor_cipher(encrypted, password)
            print(color("DECRYPTED TEXT:", C.GREEN))
            print(decrypted.decode("utf-8"))
        except Exception:
            print(color("Invalid data or password.", C.RED))

    pause()

# -------------------- STATISTICS ----------------------------

def statistics_dashboard(username):
    clear()
    banner()
    print(color("USER STATISTICS", C.YELLOW))
    line()

    notes = load_json(NOTES_FILE, {}).get(username, [])
    tasks = load_json(TASKS_FILE, {}).get(username, [])

    completed = sum(
        1 for task in tasks
        if task["completed"]
    )

    pending = len(tasks) - completed

    print("Username:", username)
    print("Total notes:", len(notes))
    print("Total tasks:", len(tasks))
    print("Completed tasks:", completed)
    print("Pending tasks:", pending)

    if tasks:
        completion = completed / len(tasks) * 100
        print("\nTASK COMPLETION:")
        progress_bar(round(completion))

    print("\nACCOUNT CREATED:")
    users = load_json(USER_FILE, {})
    print(users[username]["created"])

    pause()

# -------------------- CHATBOT -------------------------------

def chatbot():
    clear()
    banner()
    print(color("NEXUS AI SIMULATOR", C.YELLOW))
    print("A simple rule-based chatbot.")
    print("Type 'exit' to leave.")
    line()

    responses = {
        "hello": [
            "Hello, human.",
            "Welcome back to NEXUS.",
            "How can I assist you?"
        ],
        "how are you": [
            "All systems operational.",
            "I am running perfectly.",
            "My circuits are happy."
        ],
        "who are you": [
            "I am NEXUS, your terminal assistant.",
            "I am the intelligence behind NEXUS OS."
        ],
        "python": [
            "Python is an incredibly versatile language.",
            "Python is great for automation and development."
        ],
        "joke": [
            "Why do programmers prefer dark mode? Because light attracts bugs!",
            "There are 10 types of people: those who understand binary and those who don't."
        ],
        "help": [
            "Try saying hello, joke, python, or how are you."
        ]
    }

    while True:
        message = input(color("\nYOU >>> ", C.GREEN)).lower().strip()

        if message == "exit":
            break

        answer = None

        for keyword, options in responses.items():
            if keyword in message:
                answer = random.choice(options)
                break

        if answer is None:
            answer = random.choice([
                "Interesting. Tell me more.",
                "I am still learning about that.",
                "Could you explain differently?",
                "Processing your statement...",
                "That is something worth thinking about."
            ])

        typewriter("NEXUS >>> " + answer)

# -------------------- SYSTEM LOGS ---------------------------

def system_logs():
    clear()
    banner()
    print(color("SYSTEM LOGS", C.YELLOW))
    line()

    if LOG_FILE.exists():
        content = LOG_FILE.read_text(encoding="utf-8")
        print(content[-10000:])
    else:
        print("No logs found.")

    pause()

# -------------------- RANDOM GENERATOR ----------------------

def random_generator():
    clear()
    banner()
    print(color("RANDOM GENERATOR", C.YELLOW))
    line()

    print("[1] Random number")
    print("[2] Random name")
    print("[3] Random hexadecimal")
    print("[4] Random choice")
    print("[5] Random dice")
    choice = input("\nChoice: ")

    if choice == "1":
        a = int(input("Minimum: "))
        b = int(input("Maximum: "))
        print("RESULT:", random.randint(a, b))

    elif choice == "2":
        first = ["Alex", "Jordan", "Taylor", "Morgan", "Riley"]
        last = ["Stone", "Smith", "Knight", "Reed", "Blake"]
        print("NAME:", random.choice(first), random.choice(last))

    elif choice == "3":
        print(secrets.token_hex(16))

    elif choice == "4":
        choices = input("Enter choices separated by commas: ")
        items = [x.strip() for x in choices.split(",") if x.strip()]

        if items:
            print("SELECTED:", random.choice(items))

    elif choice == "5":
        sides = int(input("Number of sides: "))
        if sides > 0:
            print("DICE:", random.randint(1, sides))

    pause()

# -------------------- SETTINGS --------------------------------

def settings(username):
    clear()
    banner()
    print(color("SETTINGS", C.YELLOW))
    line()

    print("Current user:", username)
    print("Application version:", VERSION)
    print("Data directory:", DATA_DIR)
    print("Python:", sys.version)

    print("\n[1] Change password")
    print("[2] Export account data")
    print("[0] Back")

    choice = input("\nChoice: ")

    if choice == "1":
        users = load_json(USER_FILE, {})
        old = getpass.getpass("Current password: ")

        credentials = users[username]["credentials"]
        candidate = hash_password(old, credentials["salt"])

        if not secrets.compare_digest(
            candidate["hash"],
            credentials["hash"]
        ):
            print(color("Incorrect password.", C.RED))
            pause()
            return

        new = getpass.getpass("New password: ")

        if len(new) < 6:
            print("Password too short.")
            pause()
            return

        users[username]["credentials"] = hash_password(new)
        save_json(USER_FILE, users)

        print(color("PASSWORD CHANGED!", C.GREEN))
        log(f"Password changed: {username}")
        pause()

    elif choice == "2":
        export = {
            "username": username,
            "notes": load_json(NOTES_FILE, {}).get(username, []),
            "tasks": load_json(TASKS_FILE, {}).get(username, [])
        }

        filename = f"nexus_export_{username}.json"

        with open(filename, "w", encoding="utf-8") as f:
            json.dump(export, f, indent=4)

        print(color(f"EXPORTED TO {filename}", C.GREEN))
        pause()

# -------------------- MAIN APPLICATION ----------------------

def main():
    while True:
        clear()
        banner()
        line()

        print("[1] Login")
        print("[2] Register")
        print("[0] Shutdown")

        choice = input("\nNEXUS >>> ")

        if choice == "1":
            clear()
            banner()
            print(color("AUTHENTICATION REQUIRED", C.YELLOW))
            line()

            username = authenticate()

            if username:
                loading("INITIALIZING NEXUS")
                run_dashboard(username)

            else:
                print(color("ACCESS DENIED.", C.RED))
                pause()

        elif choice == "2":
            register()

        elif choice == "0":
            loading("SHUTTING DOWN")
            print(color("GOODBYE.", C.CYAN))
            break

def run_dashboard(username):
    while True:
        dashboard(username)
        choice = input(color("NEXUS >>> ", C.GREEN))

        actions = {
            "1": system_info,
            "2": calculator,
            "3": password_generator,
            "4": lambda: notes_manager(username),
            "5": lambda: task_manager(username),
            "6": games,
            "7": network_tools,
            "8": file_manager,
            "9": encryption_tool,
            "10": lambda: statistics_dashboard(username),
            "11": chatbot,
            "12": system_logs,
            "13": random_generator,
            "14": lambda: settings(username)
        }

        if choice == "0":
            log(f"User logged out: {username}")
            break

        action = actions.get(choice)

        if action:
            loading("LOADING MODULE")
            action()
        else:
            print(color("UNKNOWN COMMAND.", C.RED))
            time.sleep(0.7)

# -------------------- ENTRY POINT ---------------------------

if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print(color("\n\nNEXUS INTERRUPTED.", C.RED))
    except Exception as error:
        print(color(f"\nFATAL ERROR: {error}", C.RED))
        log(f"Fatal error: {error}")
    finally:
        print(color("\nNEXUS OS TERMINATED.", C.PURPLE))
