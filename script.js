import { initializeApp } from "https://www.gstatic.com/firebasejs/12.9.0/firebase-app.js";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  endAt,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  startAt,
  updateDoc,
} from "https://www.gstatic.com/firebasejs/12.9.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCRtJQ-y4EZ4WtSoYx1CnFlQuNb1kQW0Pk",
  authDomain: "kalkulator-6fa13.firebaseapp.com",
  projectId: "kalkulator-6fa13",
  storageBucket: "kalkulator-6fa13.firebasestorage.app",
  messagingSenderId: "556061903166",
  appId: "1:556061903166:web:6b5392630f729394bf846f",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const itemsRef = collection(db, "items");

const itemSearchInput = document.getElementById("itemSearch");
const searchDropdown = document.getElementById("searchDropdown");
const priceInput = document.getElementById("pricePerKg");
const moneyInput = document.getElementById("money");
const itemOutput = document.getElementById("itemOutput");
const kgOutput = document.getElementById("kgOutput");

const itemForm = document.getElementById("itemForm");
const editItemIdInput = document.getElementById("editItemId");
const crudItemNameInput = document.getElementById("crudItemName");
const crudItemPriceInput = document.getElementById("crudItemPrice");
const saveItemBtn = document.getElementById("saveItemBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const itemTableBody = document.getElementById("itemTableBody");
const crudModal = document.getElementById("crudModal");
const openCrudModalBtn = document.getElementById("openCrudModalBtn");
const closeCrudModalBtn = document.getElementById("closeCrudModalBtn");

let items = [];
let filteredItems = [];
let searchRequestId = 0;
let selectedItemId = "";

function formatNumber(value, decimals) {
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

function formatRupiah(value) {
  return `Rp ${formatNumber(value, 0)}`;
}

function parseRupiah(value) {
  const digitsOnly = String(value).replace(/[^\d]/g, "");
  return digitsOnly ? Number(digitsOnly) : 0;
}

function normalizeSearch(value) {
  return value.toLowerCase().trim();
}

function getSelectedItem() {
  return items.find((item) => item.id === selectedItemId) || null;
}

async function fetchFilteredItems(keyword) {
  if (!keyword) {
    return items;
  }

  try {
    const searchQuery = query(
      itemsRef,
      orderBy("name"),
      startAt(keyword),
      endAt(`${keyword}\uf8ff`),
      limit(50)
    );
    const snap = await getDocs(searchQuery);
    const queriedItems = snap.docs
      .map((entry) => ({
        id: entry.id,
        name: String(entry.data().name || ""),
        pricePerKg: Number(entry.data().pricePerKg || 0),
      }))
      .filter((item) => item.name && item.pricePerKg > 0);

    if (queriedItems.length > 0) {
      return queriedItems;
    }
  } catch (error) {
    console.error(error);
  }

  return items.filter((item) => normalizeSearch(item.name).includes(keyword));
}

async function refreshFilteredItems() {
  const keyword = normalizeSearch(itemSearchInput.value);
  const requestId = ++searchRequestId;
  const nextItems = await fetchFilteredItems(keyword);
  if (requestId !== searchRequestId) {
    return;
  }

  filteredItems = nextItems;
  renderItemOptions();
  syncSelectedItemFromInput();
  calculateWeight();
}

function renderItemOptions() {
  if (filteredItems.length === 0) {
    searchDropdown.innerHTML = '<div class="searchEmpty">Barang tidak ditemukan.</div>';
    searchDropdown.classList.toggle("show", itemSearchInput.value.trim().length > 0);
    return;
  }

  searchDropdown.innerHTML = "";
  for (const item of filteredItems) {
    const option = document.createElement("div");
    option.className = "searchOption";
    option.dataset.id = item.id;
    option.dataset.name = item.name;
    option.textContent = `${item.name} - Rp ${formatNumber(item.pricePerKg, 0)}`;
    searchDropdown.append(option);
  }

  searchDropdown.classList.toggle("show", itemSearchInput.value.trim().length > 0);
}

function syncSelectedItemFromInput() {
  const keyword = normalizeSearch(itemSearchInput.value);
  if (!keyword) {
    selectedItemId = "";
    return;
  }

  const exact = filteredItems.find((item) => normalizeSearch(item.name) === keyword)
    || items.find((item) => normalizeSearch(item.name) === keyword);
  selectedItemId = exact ? exact.id : "";
}

function chooseItemById(id) {
  const picked = items.find((item) => item.id === id);
  if (!picked) {
    return;
  }

  selectedItemId = picked.id;
  itemSearchInput.value = picked.name;
  searchDropdown.classList.remove("show");
  calculateWeight();
}

function renderItemTable() {
  if (items.length === 0) {
    itemTableBody.innerHTML = '<tr><td class="emptyCell" colspan="3">Belum ada data barang.</td></tr>';
    return;
  }

  itemTableBody.innerHTML = "";
  for (const item of items) {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${item.name}</td>
      <td>Rp ${formatNumber(item.pricePerKg, 0)}</td>
      <td>
        <div class="rowActions">
          <button type="button" data-action="edit" data-id="${item.id}">Edit</button>
          <button type="button" class="ghost" data-action="delete" data-id="${item.id}">Hapus</button>
        </div>
      </td>
    `;
    itemTableBody.append(row);
  }
}

function resetCrudForm() {
  editItemIdInput.value = "";
  itemForm.reset();
  saveItemBtn.textContent = "Simpan Barang";
  cancelEditBtn.style.display = "none";
}

function setEditMode(item) {
  editItemIdInput.value = item.id;
  crudItemNameInput.value = item.name;
  crudItemPriceInput.value = formatRupiah(item.pricePerKg);
  saveItemBtn.textContent = "Update Barang";
  cancelEditBtn.style.display = "inline-block";
}

function calculateWeight() {
  const selectedItem = getSelectedItem();
  const money = parseRupiah(moneyInput.value);

  if (!selectedItem) {
    itemOutput.textContent = "-";
    priceInput.value = "-";
    kgOutput.textContent = "0.000 kg";
    return;
  }

  itemOutput.textContent = selectedItem.name;
  priceInput.value = formatRupiah(selectedItem.pricePerKg);

  if (money <= 0 || Number.isNaN(money)) {
    kgOutput.textContent = "0.000 kg";
    return;
  }

  const weightKg = money / selectedItem.pricePerKg;

  kgOutput.textContent = `${formatNumber(weightKg, 3)} kg`;
}

function renderAll() {
  renderItemTable();
  void refreshFilteredItems();
}

function handleRupiahInput(event) {
  const amount = parseRupiah(event.target.value);
  event.target.value = amount > 0 ? formatRupiah(amount) : "";
}

function openCrudModal() {
  crudModal.classList.add("show");
  crudModal.setAttribute("aria-hidden", "false");
}

function closeCrudModal() {
  crudModal.classList.remove("show");
  crudModal.setAttribute("aria-hidden", "true");
}

async function seedDefaultItemsIfEmpty() {
  const snap = await getDocs(itemsRef);
  if (!snap.empty) {
    return;
  }

  const defaults = [
    { name: "Beras Premium", pricePerKg: 28000 },
    { name: "Gula Pasir", pricePerKg: 18000 },
    { name: "Tepung Terigu", pricePerKg: 14000 },
    { name: "Telur Ayam", pricePerKg: 30000 },
  ];

  await Promise.all(
    defaults.map((item) =>
      addDoc(itemsRef, {
        name: item.name,
        pricePerKg: item.pricePerKg,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    )
  );
}

itemForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = crudItemNameInput.value.trim();
  const pricePerKg = parseRupiah(crudItemPriceInput.value);
  const editId = editItemIdInput.value;

  if (!name || !Number.isFinite(pricePerKg) || pricePerKg <= 0) {
    return;
  }

  try {
    if (editId) {
      await updateDoc(doc(db, "items", editId), {
        name,
        pricePerKg,
        updatedAt: serverTimestamp(),
      });
      if (selectedItemId === editId) {
        itemSearchInput.value = name;
      }
    } else {
      const createdRef = await addDoc(itemsRef, {
        name,
        pricePerKg,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      selectedItemId = createdRef.id;
      itemSearchInput.value = name;
    }
    resetCrudForm();
  } catch (error) {
    console.error(error);
    alert("Gagal menyimpan data ke Firestore.");
  }
});

cancelEditBtn.addEventListener("click", resetCrudForm);

itemTableBody.addEventListener("click", async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  const action = target.dataset.action;
  const id = target.dataset.id;
  if (!action || !id) {
    return;
  }

  if (action === "edit") {
    const item = items.find((entry) => entry.id === id);
    if (item) {
      setEditMode(item);
    }
    return;
  }

  if (action === "delete") {
    try {
      await deleteDoc(doc(db, "items", id));
      if (selectedItemId === id) {
        selectedItemId = "";
        itemSearchInput.value = "";
      }
      if (editItemIdInput.value === id) {
        resetCrudForm();
      }
    } catch (error) {
      console.error(error);
      alert("Gagal menghapus data dari Firestore.");
    }
  }
});

moneyInput.addEventListener("input", (event) => {
  handleRupiahInput(event);
  calculateWeight();
});
crudItemPriceInput.addEventListener("input", handleRupiahInput);
itemSearchInput.addEventListener("input", () => {
  void refreshFilteredItems();
});

itemSearchInput.addEventListener("focus", () => {
  if (itemSearchInput.value.trim().length > 0) {
    searchDropdown.classList.add("show");
  }
});

searchDropdown.addEventListener("mousedown", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  const option = target.closest(".searchOption");
  if (!(option instanceof HTMLElement)) {
    return;
  }

  const id = option.dataset.id;
  if (!id) {
    return;
  }

  event.preventDefault();
  chooseItemById(id);
});

document.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  if (target !== itemSearchInput && !searchDropdown.contains(target)) {
    searchDropdown.classList.remove("show");
  }
});
openCrudModalBtn.addEventListener("click", openCrudModal);
closeCrudModalBtn.addEventListener("click", closeCrudModal);

crudModal.addEventListener("click", (event) => {
  if (event.target === crudModal) {
    closeCrudModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && crudModal.classList.contains("show")) {
    closeCrudModal();
  }
});

onSnapshot(query(itemsRef), (snapshot) => {
  items = snapshot.docs
    .map((entry) => ({
      id: entry.id,
      name: String(entry.data().name || ""),
      pricePerKg: Number(entry.data().pricePerKg || 0),
    }))
    .filter((item) => item.name && item.pricePerKg > 0)
    .sort((a, b) => a.name.localeCompare(b.name, "id"));

  renderItemTable();
  void refreshFilteredItems();
});

resetCrudForm();
renderAll();
seedDefaultItemsIfEmpty().catch((error) => {
  console.error(error);
});
