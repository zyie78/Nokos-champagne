
document.querySelectorAll(".copy").forEach(button => {
  button.addEventListener("click", async () => {
    const number = button.dataset.copy;

    try {
      await navigator.clipboard.writeText(number);
      button.textContent = "Tersalin!";
      setTimeout(() => {
        button.textContent = "Salin";
      }, 1500);
    } catch {
      alert("Salin nomor: " + number);
    }
  });
});

document.getElementById("search").addEventListener("input", event => {
  const query = event.target.value.toLowerCase();

  document.querySelectorAll(".country-grid div").forEach(country => {
    country.style.display =
      country.textContent.toLowerCase().includes(query)
        ? "block"
        : "none";
  });
});
