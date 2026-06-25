const API_BASE = "https://ce.judge0.com";
const JAVA_LANGUAGE_ID = 62;

const defaultCode = `import java.util.Scanner;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    String name = sc.hasNextLine() ? sc.nextLine() : "Java";
    System.out.println("Hello, " + name + "!");
  }
}`;

const codeEditor = document.querySelector("#codeEditor");
const inputBox = document.querySelector("#inputBox");
const outputBox = document.querySelector("#outputBox");
const lineNumbers = document.querySelector("#lineNumbers");
const runButton = document.querySelector("#runButton");
const clearButton = document.querySelector("#clearButton");
const themeToggle = document.querySelector("#themeToggle");
const statusLabel = document.querySelector("#statusLabel");
const runtimeLabel = document.querySelector("#runtimeLabel");

function setTheme(theme) {
  document.body.classList.toggle("dark-theme", theme === "dark");
  localStorage.setItem("java-compiler-theme", theme);
}

function loadTheme() {
  const savedTheme = localStorage.getItem("java-compiler-theme");
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  setTheme(savedTheme || (prefersDark ? "dark" : "light"));
}

function updateLineNumbers() {
  const count = codeEditor.value.split("\n").length;
  lineNumbers.textContent = Array.from({ length: count }, (_, index) => index + 1).join("\n");
}

function setStatus(text, state = "") {
  statusLabel.textContent = text;
  statusLabel.className = state;
}

async function loadJavaRuntime() {
  try {
    const response = await fetch(`${API_BASE}/languages`);
    if (!response.ok) {
      throw new Error("Runtime request failed");
    }

    const languages = await response.json();
    const javaRuntime = languages.find((language) => language.id === JAVA_LANGUAGE_ID);

    if (javaRuntime?.name) {
      runtimeLabel.textContent = javaRuntime.name.replace("OpenJDK ", "");
      return;
    }
  } catch {
    // The compiler endpoint can still run even if the language label request fails.
  }

  runtimeLabel.textContent = "Java";
}

function formatResult(result) {
  const compileOutput = result.compile_output || "";
  const stdout = result.stdout || "";
  const stderr = result.stderr || "";
  const message = result.message || "";
  const statusText = result.status?.description || "";
  const parts = [];

  if (compileOutput.trim()) {
    parts.push(compileOutput.trimEnd());
  }

  if (stdout.trim()) {
    parts.push(stdout.trimEnd());
  }

  if (stderr.trim()) {
    parts.push(stderr.trimEnd());
  }

  if (message.trim()) {
    parts.push(message.trimEnd());
  }

  if (statusText && statusText !== "Accepted") {
    parts.push(`Status: ${statusText}`);
  }

  return parts.join("\n\n") || "Program finished with no output.";
}

async function runCode() {
  const source = codeEditor.value.trimEnd();

  if (!source.trim()) {
    outputBox.value = "Write Java code before running.";
    setStatus("Waiting", "error");
    return;
  }

  runButton.disabled = true;
  setStatus("Running", "running");
  outputBox.value = "Compiling and running...";

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch(`${API_BASE}/submissions?base64_encoded=false&wait=true`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        source_code: source,
        language_id: JAVA_LANGUAGE_ID,
        stdin: inputBox.value
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`Compiler API returned ${response.status}`);
    }

    const result = await response.json();
    const hasError = result.status?.id !== 3;

    outputBox.value = formatResult(result);
    setStatus(hasError ? "Finished" : "Done", hasError ? "error" : "");
  } catch (error) {
    const message = error.name === "AbortError"
      ? "The request timed out."
      : "Could not reach the compiler API.";

    outputBox.value = `${message}\n\n${error.message || error}`;
    setStatus("Error", "error");
  } finally {
    window.clearTimeout(timeoutId);
    runButton.disabled = false;
  }
}

codeEditor.addEventListener("input", () => {
  updateLineNumbers();
  localStorage.setItem("java-compiler-code", codeEditor.value);
});

codeEditor.addEventListener("scroll", () => {
  lineNumbers.scrollTop = codeEditor.scrollTop;
});

codeEditor.addEventListener("keydown", (event) => {
  if (event.key !== "Tab") {
    return;
  }

  event.preventDefault();
  const start = codeEditor.selectionStart;
  const end = codeEditor.selectionEnd;
  codeEditor.value = `${codeEditor.value.slice(0, start)}  ${codeEditor.value.slice(end)}`;
  codeEditor.selectionStart = codeEditor.selectionEnd = start + 2;
  updateLineNumbers();
});

inputBox.addEventListener("input", () => {
  localStorage.setItem("java-compiler-input", inputBox.value);
});

themeToggle.addEventListener("click", () => {
  const nextTheme = document.body.classList.contains("dark-theme") ? "light" : "dark";
  setTheme(nextTheme);
});

clearButton.addEventListener("click", () => {
  outputBox.value = "";
  setStatus("Ready");
});

runButton.addEventListener("click", runCode);

loadTheme();
codeEditor.value = localStorage.getItem("java-compiler-code") || defaultCode;
inputBox.value = localStorage.getItem("java-compiler-input") || "Codex";
updateLineNumbers();
loadJavaRuntime();
