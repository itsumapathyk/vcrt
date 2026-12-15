const groups = [
 {name:"Browser Basics & Navigation",icon:"🌐",desc:"Get comfortable with browser control, navigation and page behaviour.",items:[
  ["Launch browser and navigate","Open a URL and verify that the expected page loads.","Beginner","Home Page"],
  ["Verify page title and URL","Assert the page title and current URL.","Beginner","Home Page"],
  ["Navigate backward and forward","Move through browser history and validate each page.","Beginner","Navigation Page"],
  ["Reload a page","Refresh the page and verify that content is available.","Beginner","Home Page"],
  ["Handle multiple tabs","Open a new tab, switch between pages and validate content.","Intermediate","Multi-Tab Page"]
 ]},
 {name:"Locators & Web Elements",icon:"🎯",desc:"Practise reliable locator strategies and element state handling.",items:[
  ["Locate elements by ID and CSS","Find inputs and buttons using CSS selectors.","Beginner","Locator Practice Page"],
  ["Locate elements using XPath","Build relative XPath locators for nested elements.","Beginner","Locator Practice Page"],
  ["Locate by role and accessible name","Use role-based locators for accessible controls.","Beginner","Accessibility Page"],
  ["Locate by label and placeholder","Identify form fields using user-facing attributes.","Beginner","Form Page"],
  ["Handle duplicate and hidden elements","Disambiguate matching elements and inspect visibility.","Intermediate","Dynamic Elements Page"]
 ]},
 {name:"Forms & User Input",icon:"📝",desc:"Automate common form controls and validate user input.",items:[
  ["Fill text and password fields","Enter values and verify the resulting field state.","Beginner","Registration Page"],
  ["Select radio buttons and checkboxes","Choose options and assert checked state.","Beginner","Preferences Page"],
  ["Select dropdown options","Choose a value from a standard select control.","Beginner","Dropdown Page"],
  ["Handle date picker","Select a date and validate the displayed value.","Intermediate","Date Picker Page"],
  ["Upload a file","Attach a file and verify the uploaded filename.","Intermediate","File Upload Page"]
 ]},
 {name:"Mouse, Keyboard & Dialogs",icon:"🖱️",desc:"Work with user interactions, keyboard input and browser dialogs.",items:[
  ["Hover over a menu","Reveal a submenu and interact with its options.","Beginner","Mouse Actions Page"],
  ["Right-click and double-click","Perform alternate mouse actions and verify outcomes.","Intermediate","Mouse Actions Page"],
  ["Drag and drop","Move an item into a target area and validate placement.","Intermediate","Drag and Drop Page"],
  ["Keyboard actions","Use Enter, Tab and keyboard shortcuts to operate controls.","Intermediate","Keyboard Actions Page"],
  ["Handle JavaScript alerts","Accept, dismiss and verify browser alert dialogs.","Intermediate","JavaScript Alerts Page"]
 ]},
 {name:"Tables, Frames & Dynamic Content",icon:"📊",desc:"Practise structured data, embedded content and asynchronous UI.",items:[
  ["Read and search a web table","Find a row by a value and validate its columns.","Beginner","Employee Table"],
  ["Sort and paginate table data","Change sort order and move between result pages.","Intermediate","Sortable Table"],
  ["Handle iframes","Locate and interact with elements inside a frame.","Intermediate","IFrame Page"],
  ["Handle Shadow DOM","Locate elements inside a shadow root.","Advanced","Shadow DOM Page"],
  ["Wait for dynamic content","Wait for an element to appear or disappear before asserting.","Intermediate","Dynamic Loading Page"]
 ]},
 {name:"Real-World Workflows",icon:"🛒",desc:"Combine locators, assertions and workflows in realistic applications.",items:[
  ["Valid and invalid login","Test successful sign-in and error validation.","Beginner","Login Page"],
  ["User registration and validation","Complete a registration form and test validation messages.","Intermediate","Registration Page"],
  ["Search and filter products","Search a catalogue and apply product filters.","Intermediate","Shopping Page"],
  ["Add and update cart items","Add products, change quantities and verify totals.","Intermediate","Shopping Cart Page"],
  ["Complete checkout workflow","Enter delivery details and verify order confirmation.","Advanced","Checkout Page"]
 ]}
];

const categoryList = document.getElementById("category-list");
const search = document.getElementById("search");
const empty = document.getElementById("empty-state");
let activeLevel = "All";

function render(){
 const term = search.value.trim().toLowerCase();
 categoryList.innerHTML = "";
 let visibleTotal = 0;
 groups.forEach((group, gi) => {
   const items = group.items.filter(item => {
     const matchesLevel = activeLevel === "All" || item[2] === activeLevel;
     const matchesText = !term || item.join(" ").toLowerCase().includes(term) || group.name.toLowerCase().includes(term);
     return matchesLevel && matchesText;
   });
   if(!items.length) return;
   visibleTotal += items.length;
   const section = document.createElement("section");
   section.className = "category-block";
   const cards = items.map((item, i) => {
     const levelClass = item[2].toLowerCase();
     const demoMap = {
       "Launch browser and navigate":"practice/playwright/index.html",
       "Verify page title and URL":"practice/playwright/index.html",
       "Navigate backward and forward":"practice/playwright/navigation.html",
       "Reload a page":"practice/playwright/index.html",
       "Handle multiple tabs":"practice/playwright/navigation.html",
       "Locate elements by ID and CSS":"practice/playwright/locators.html",
       "Locate elements using XPath":"practice/playwright/locators.html",
       "Locate by role and accessible name":"practice/playwright/locators.html",
       "Locate by label and placeholder":"practice/playwright/locators.html",
       "Handle duplicate and hidden elements":"practice/playwright/locators.html",
       "Fill text and password fields":"practice/playwright/registration.html",
       "Select radio buttons and checkboxes":"practice/playwright/dropdowns.html",
       "Select dropdown options":"practice/playwright/dropdowns.html",
       "Handle date picker":"practice/playwright/registration.html",
       "Upload a file":"practice/playwright/registration.html",
       "Valid and invalid login":"practice/playwright/login.html",
       "User registration and validation":"practice/playwright/registration.html",
       "Search and filter products":"playwrightdemo.html"
     };
     const target = demoMap[item[0]];
     return `<article class="scenario-card">
       <div class="card-top"><span class="scenario-number">SCENARIO ${String(gi*5 + group.items.indexOf(item) + 1).padStart(2,"0")}</span><span class="level ${levelClass}">${item[2]}</span></div>
       <h4>${item[0]}</h4><p>${item[1]}</p>
       <div class="card-footer"><span>UI: ${item[3]}</span>${target ? `<a class="coming-soon" href="${target}">Open demo →</a>` : `<span class="coming-soon">Coming in Phase 2</span>`}</div>
     </article>`;
   }).join("");
   section.innerHTML = `<div class="category-title"><span class="category-icon">${group.icon}</span><div><h3>${group.name}</h3><p>${group.desc}</p></div></div><div class="scenario-grid">${cards}</div>`;
   categoryList.appendChild(section);
 });
 empty.hidden = visibleTotal !== 0;
}
search.addEventListener("input", render);
document.querySelectorAll(".filter").forEach(button => button.addEventListener("click", () => {
 document.querySelectorAll(".filter").forEach(b => b.classList.remove("active"));
 button.classList.add("active");
 activeLevel = button.dataset.level;
 render();
}));
render();
