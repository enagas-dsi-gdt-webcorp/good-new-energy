import { createOptimizedPicture } from '../../scripts/aem.js';
import { moveInstrumentation } from '../../scripts/scripts.js';

export default function decorate(block) {
  /* change to ul, li */
  const ul = document.createElement('ul');
  [...block.children].forEach((row) => {
    const li = document.createElement('li');
    moveInstrumentation(row, li);
    while (row.firstElementChild) li.append(row.firstElementChild);
    [...li.children].forEach((div) => {
      if (div.children.length === 1 && div.querySelector('picture')) div.className = 'cards-card-image';
      else {
        div.className = 'cards-card-body';
        const paragraphs = div.querySelectorAll('p');
        paragraphs[0]?.classList.add('categoria');
        const categoryTitle = paragraphs[0]?.querySelector('a')?.getAttribute('title')?.trim().toLowerCase();
        if (categoryTitle) li.classList.add(categoryTitle.replace(/\s+/g, '-'));
        paragraphs[1]?.classList.add('copete');
      }
    });
    ul.append(li);
  });
  ul.querySelectorAll('picture > img').forEach((img) => {
    const optimizedPic = createOptimizedPicture(img.src, img.alt, false, [{ width: '750' }]);
    const optimizedImg = optimizedPic.querySelector('img');
    if (img.hasAttribute('width')) optimizedImg.width = Number(img.getAttribute('width'));
    if (img.hasAttribute('height')) optimizedImg.height = Number(img.getAttribute('height'));
    if (!img.alt.trim()) img.alt = '';
    moveInstrumentation(img, optimizedPic.querySelector('img'));
    img.closest('picture').replaceWith(optimizedPic);
  });
  block.replaceChildren(ul);
}
