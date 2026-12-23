// Confirm JavaScript loaded in the console.
console.log("Gym Track App: JavaScript connectat");

// Find the form element.
const form = document.querySelector("form");
console.log(form);

// Find the list where sets will appear.
const workoutList = document.querySelector("#workout-list");
console.log(workoutList);

// Find the cancel-edit button.
const cancelEditButton = document.querySelector("#cancel-edit");

// Load saved sets, or start with an empty array.
const savedSets = localStorage.getItem("gymTrackSets");
const workoutSets = savedSets ? JSON.parse(savedSets) : [];

// null means the form is adding a new set.
let editingSetId = null;

// Display one set in the daily list.
function displaySet(workoutSet) {
  const listItem = document.createElement("li");
  listItem.textContent =
    `${workoutSet.exerciseName} — ${workoutSet.weight} kg × ${workoutSet.reps} repeticions`;

  // Add an edit button to this set.
  const editButton = document.createElement("button");
  editButton.type = "button";
  editButton.textContent = "Edita";
  listItem.appendChild(editButton);

  // Load this set into the form for editing.
  editButton.addEventListener("click", () => {
    editingSetId = workoutSet.id;

    document.querySelector("#workout-date").value = workoutSet.date;
    document.querySelector("#exercise").value = workoutSet.exercise;
    document.querySelector("#weight").value = workoutSet.weight;
    document.querySelector("#reps").value = workoutSet.reps;

    form.querySelector('button[type="submit"]').textContent = "Desa els canvis";
    cancelEditButton.hidden = false;
  });

  // Add a delete button to this set.
  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.textContent = "Elimina";
  listItem.appendChild(deleteButton);

  // Delete this set, save and refresh.
  deleteButton.addEventListener("click", () => {
    const index = workoutSets.findIndex((set) => set.id === workoutSet.id);
    if (index === -1) return;

    workoutSets.splice(index, 1);

    // Leave editing mode if the edited set was deleted.
    if (editingSetId === workoutSet.id) {
      cancelEditButton.click();
    }
    
    localStorage.setItem("gymTrackSets", JSON.stringify(workoutSets));
    renderSets();
  });

  workoutList.appendChild(listItem);
}

// Rebuild the visible list from the stored sets.
function renderSets() {
  workoutList.textContent = "";
  // Display only sets matching the selected date.
  const selectedDate = document.querySelector("#workout-date").value;
  const dailySets = workoutSets.filter((set) => set.date === selectedDate);
  dailySets.forEach(displaySet);
}

// Start with today's date in the user's local timezone.
const today = new Date();
const year = today.getFullYear();
const month = String(today.getMonth() + 1).padStart(2, "0");
const day = String(today.getDate()).padStart(2, "0");

document.querySelector("#workout-date").value = `${year}-${month}-${day}`;

// Display saved sets when the page opens.
renderSets();

// Run this function on form submission.
form.addEventListener("submit", (event) => {
  // Prevent the default page reload.
  event.preventDefault();
  console.log("Formulari enviat");

  // Read the current date (YYYY-MM-DD) and exercise value as strings.
  const date = document.querySelector("#workout-date").value;
  console.log(date);

  const exercise = document.querySelector("#exercise").value;
  const exerciseName = 
    document.querySelector("#exercise").selectedOptions[0].textContent;
  console.log(exercise);

  // Convert weight and reps from input text to numbers.
  const weight = Number(document.querySelector("#weight").value);
  console.log(weight);

  const reps = Number(document.querySelector("#reps").value);
  console.log(reps);

  // Group the submitted values into one set.
  const workoutSet = {
    id: editingSetId ?? crypto.randomUUID(),
    date: date,
    exercise: exercise, 
    exerciseName: exerciseName,
    weight: weight,
    reps: reps
  };
  console.log(workoutSet);

  // Add a new set or replace the one being edited.
  if (editingSetId === null) {
    workoutSets.push(workoutSet);
  } else {
    const index = workoutSets.findIndex((set) => set.id === editingSetId);
    if (index === -1) return;

    workoutSets[index] = workoutSet;
  }

  // Save all sets in this browser.
  localStorage.setItem("gymTrackSets", JSON.stringify(workoutSets));

  // Return to adding new sets.
  editingSetId = null;
  cancelEditButton.hidden = true;
  form.querySelector('button[type="submit"]').textContent = "Afegeix sèrie";

  renderSets();

});

// Leave editing mode when switching dates.
document.querySelector("#workout-date").addEventListener("change", () => {
  if (editingSetId !== null) {
    cancelEditButton.click();
  }

  renderSets();
});

// Cancel editing without changing saved data.
cancelEditButton.addEventListener("click", () => {
  const selectedDate = document.querySelector("#workout-date").value;

  editingSetId = null;
  form.reset();
  document.querySelector("#workout-date").value = selectedDate;

  cancelEditButton.hidden = true;
  form.querySelector('button[type="submit"]').textContent = "Afegeix sèrie";
});
