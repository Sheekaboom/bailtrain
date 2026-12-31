// Keep the ticket's details when switching between the new and original site
for (const link of document.querySelectorAll(".switch a")) link.search = location.search;
