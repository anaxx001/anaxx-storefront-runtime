// Only public resources. No account credentials, database or payment SDKs.
const root = document.getElementById("root");
document.addEventListener(
  "error",
  (event) => {
    const img = event.target;
    if (
      img instanceof HTMLImageElement &&
      img.getAttribute("src") != "/assets/strand.svg"
    ) {
      img.src = "/assets/strand.svg";
      img.classList.add("fallback");
    }
  },
  true,
);
try {
  const { mount } = await import("./pages.js");
  mount(root);
} catch (error) {
  console.error("Store initialization failed", error);
  root.textContent = "";
  const message = document.createElement("p");
  message.className = "loading";
  message.role = "alert";
  message.textContent = "The collection is unavailable right now. ";
  const retry = document.createElement("button");
  retry.className = "btn";
  retry.textContent = "Try again";
  retry.onclick = () => location.reload();
  message.append(retry);
  root.append(message);
}
