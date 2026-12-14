initColorPresets('categoryColorPresets', 'categoryColorInput', CATEGORY_COLOR_PRESETS);

document.getElementById('saveCategoryButton').addEventListener('click', () => saveRecordClick('categories'));
document.getElementById('resetCategoryButton').addEventListener('click', () => resetRecordClick('categories'));
document.getElementById('categoriesViewListButton').addEventListener('click', () => viewModeClick('categories', 'list'));
document.getElementById('categoriesViewGridButton').addEventListener('click', () => viewModeClick('categories', 'grid'));
document.getElementById('clearCategoriesSelectionButton').addEventListener('click', () => clearSelectionClick('categories'));
document.getElementById('batchDeleteCategoriesButton').addEventListener('click', () => batchDeleteButtonClick('categories'));