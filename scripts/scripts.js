import {
  loadHeader,
  loadFooter,
  getMetadata,
  decorateIcons,
  decorateSections,
  decorateBlocks,
  decorateTemplateAndTheme,
  waitForFirstImage,
  loadSection,
  loadSections,
  loadCSS,
} from './aem.js';

/**
 * Moves all the attributes from a given elmenet to another given element.
 * @param {Element} from the element to copy attributes from
 * @param {Element} to the element to copy attributes to
 */
export function moveAttributes(from, to, attributes) {
  if (!attributes) {
    // eslint-disable-next-line no-param-reassign
    attributes = [...from.attributes].map(({ nodeName }) => nodeName);
  }
  attributes.forEach((attr) => {
    const value = from.getAttribute(attr);
    if (value) {
      to?.setAttribute(attr, value);
      from.removeAttribute(attr);
    }
  });
}

/**
 * Move instrumentation attributes from a given element to another given element.
 * @param {Element} from the element to copy attributes from
 * @param {Element} to the element to copy attributes to
 */
export function moveInstrumentation(from, to) {
  moveAttributes(
    from,
    to,
    [...from.attributes]
      .map(({ nodeName }) => nodeName)
      .filter((attr) => attr.startsWith('data-aue-') || attr.startsWith('data-richtext-')),
  );
}

/**
 * load fonts.css and set a session storage flag
 */
async function loadFonts() {
  await loadCSS(`${window.hlx.codeBasePath}/styles/fonts.css`);
  try {
    if (!window.location.hostname.includes('localhost')) sessionStorage.setItem('fonts-loaded', 'true');
  } catch (e) {
    // do nothing
  }
}

/**
 * Builds all synthetic blocks in a container element.
 * @param {Element} main The container element
 */
function buildAutoBlocks() {
  try {
    // TODO: add auto block, if needed
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Auto Blocking failed', error);
  }
}

/**
 * Decorates formatted links to style them as buttons.
 * @param {HTMLElement} main The main container element
 */
export function decorateButtons(main) {
  main.querySelectorAll('p a[href]').forEach((a) => {
    a.title = a.title || a.textContent;
    const p = a.closest('p');
    const text = a.textContent.trim();

    // quick structural checks
    if (a.querySelector('img') || p.textContent.trim() !== text) return;

    // skip URL display links
    try {
      if (new URL(a.href).href === new URL(text, window.location).href) return;
    } catch { /* continue */ }

    // require authored formatting for buttonization
    const strong = a.closest('strong');
    const em = a.closest('em');
    if (!strong && !em) return;

    p.className = 'button-wrapper';
    a.className = 'button';
    if (strong && em) { // high-impact call-to-action
      a.classList.add('accent');
      const outer = strong.contains(em) ? strong : em;
      outer.replaceWith(a);
    } else if (strong) {
      a.classList.add('primary');
      strong.replaceWith(a);
    } else {
      a.classList.add('secondary');
      em.replaceWith(a);
    }
  });
}

function unwrapStandaloneImages(main) {
  main.querySelectorAll('p').forEach((paragraph) => {
    if (paragraph.textContent.trim() || !paragraph.children.length) return;
    const onlyImages = [...paragraph.children].every((child) => {
      if (child.matches('a') && child.children.length !== 1) return false;
      const image = child.matches('a') ? child.firstElementChild : child;
      return image?.matches('img') || (image?.matches('picture') && image.querySelector('img'));
    });
    if (!onlyImages) return;

    if (paragraph.attributes.length) {
      const wrapper = document.createElement('div');
      [...paragraph.attributes].forEach(({ name, value }) => wrapper.setAttribute(name, value));
      wrapper.append(...paragraph.childNodes);
      paragraph.replaceWith(wrapper);
    } else {
      paragraph.replaceWith(...paragraph.childNodes);
    }
  });
}

const ENAGAS_ORIGIN = 'https://www.enagas.es';
const ENAGAS_LOGO = `${ENAGAS_ORIGIN}/etc.clientlibs/enagas/clientlibs/clientlib-site/resources/imgs/logo-enagas-520x520-1.png/`;
const ENAGAS_AUTHOR_URL = `${ENAGAS_ORIGIN}/es/autores/enagas`;
const SOCIAL_PROFILES = [
  'https://es.linkedin.com/company/enagas',
  'https://x.com/enagas',
  'https://www.instagram.com/enagasoficial/',
  'https://www.facebook.com/EnagasOficial/',
  'https://www.youtube.com/channel/UC1gEGcl-G7p8INsNKe9YZyg',
];

function setHeadMeta(attributes) {
  const meta = document.createElement('meta');
  Object.entries(attributes).forEach(([name, value]) => {
    if (value) meta.setAttribute(name, value);
  });
  document.head.append(meta);
  return meta;
}

function removeDuplicateHeadElements(selector, keep) {
  document.head.querySelectorAll(selector).forEach((element) => {
    if (element !== keep) element.remove();
  });
}

function absoluteCanonical() {
  const authored = getMetadata('canonical', document);
  if (authored) {
    try {
      return new URL(authored, ENAGAS_ORIGIN).href;
    } catch (error) {
      /* Use the generated canonical below. */
    }
  }
  const path = window.location.pathname.replace(/\/+/g, '/');
  return new URL(path || '/', ENAGAS_ORIGIN).href;
}

function normalizedMetaText(value) {
  return value?.replace(/\s+/g, ' ').trim() || '';
}

function pathnameIncludesArticle(pathname) {
  return pathname.includes('/blog/')
        && !pathname.endsWith('/blog/')
        && !/\/(page\/\d+|sostenibles|innovadores|comprometidos|proactivos)\/?$/.test(pathname);
}

function addJsonLd(data) {
  if (!data) return;
  const script = document.createElement('script');
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(data);
  document.head.append(script);
}

function decorateSeo() {
  const { pathname } = window.location;
  const language = pathname.startsWith('/en/') || pathname === '/en' ? 'en' : 'es';
  document.documentElement.lang = language;

  let canonical = absoluteCanonical();
  try {
    canonical = new URL(canonical, ENAGAS_ORIGIN).href;
  } catch (error) {
    canonical = new URL(pathname, ENAGAS_ORIGIN).href;
  }

  document.head.querySelectorAll('link[rel="canonical"]').forEach((link) => link.remove());
  const canonicalLink = document.createElement('link');
  canonicalLink.rel = 'canonical';
  canonicalLink.href = canonical;
  document.head.append(canonicalLink);

  document.head.querySelectorAll('link[rel="prev"], link[rel="next"]').forEach((link) => link.remove());
  const pageMatch = pathname.match(/\/page\/(\d+)\/?$/);
  if (pageMatch) {
    const pageNumber = Number(pageMatch[1]);
    if (pageNumber > 1) {
      const previousPath = pageNumber === 2
        ? pathname.replace(/\/page\/2\/?$/, '/')
        : pathname.replace(/\/page\/(\d+)\/?$/, `/page/${pageNumber - 1}/`);
      const previous = document.createElement('link');
      previous.rel = 'prev';
      previous.href = new URL(previousPath, ENAGAS_ORIGIN).href;
      document.head.append(previous);
      const pageTitle = normalizedMetaText(document.title);
      if (pageTitle && !pageTitle.includes(`- Página ${pageNumber}`)) {
        document.title = `${pageTitle.replace(/ \| Enagás$/, '')} - Página ${pageNumber} | Enagás`;
      }
    }
  }
  const previousUrl = getMetadata('prev', document);
  const nextUrl = getMetadata('next', document);
  [previousUrl, nextUrl].filter(Boolean).forEach((href, index) => {
    const link = document.createElement('link');
    link.rel = index === 0 ? 'prev' : 'next';
    link.href = new URL(href, ENAGAS_ORIGIN).href;
    document.head.append(link);
  });

  const title = normalizedMetaText(document.title);
  const h1 = normalizedMetaText(document.querySelector('main h1')?.textContent);
  if (title && pathname.includes('/blog/') && !pathname.endsWith('/blog/') && !title.includes('| Enagás')) {
    const suffix = ' | Enagás';
    document.title = `${title.slice(0, Math.max(1, 60 - suffix.length)).trimEnd()}${suffix}`;
  }
  const description = normalizedMetaText(getMetadata('description', document)
        || getMetadata('jcr:description', document)
        || h1);
  const image = getMetadata('image', document);
  const ogImage = image ? new URL(image, ENAGAS_ORIGIN).href : '';
  const firstImage = document.querySelector('main img');
  const ogImageAlt = getMetadata('og:image:alt', document) || firstImage?.getAttribute('alt') || '';
  const ogImageWidth = firstImage?.getAttribute('width') || '';
  const ogImageHeight = firstImage?.getAttribute('height') || '';
  const author = 'Enagás';
  const publicationDate = getMetadata('publicationDate', document);
  const modifiedDate = getMetadata('lastModified', document) || publicationDate;
  const isSearchPage = pathname.includes('/resultados-busqueda/')
        || new URLSearchParams(window.location.search).has('searchParam');
  const robots = isSearchPage ? 'noindex, follow' : (getMetadata('robots', document) || 'index, follow');

  let authorMeta = document.head.querySelector('meta[name="author"]');
  if (authorMeta) {
    authorMeta.content = author;
  } else {
    authorMeta = setHeadMeta({ name: 'author', content: author });
  }
  removeDuplicateHeadElements('meta[name="author"]', authorMeta);

  let publisherMeta = document.head.querySelector('meta[name="publisher"]');
  if (publisherMeta) {
    publisherMeta.content = author;
  } else {
    publisherMeta = setHeadMeta({ name: 'publisher', content: author });
  }
  removeDuplicateHeadElements('meta[name="publisher"]', publisherMeta);

  let robotsMeta = document.head.querySelector('meta[name="robots"]');
  if (robotsMeta) {
    robotsMeta.content = robots;
  } else {
    robotsMeta = setHeadMeta({ name: 'robots', content: robots });
  }
  removeDuplicateHeadElements('meta[name="robots"]', robotsMeta);

  const socialTitle = getMetadata('og:title', document) || title;
  const socialDescription = getMetadata('og:description', document) || description;
  const socialLocale = language === 'en' ? 'en_GB' : 'es_ES';
  const socialValues = {
    'og:title': socialTitle,
    'og:description': socialDescription,
    'og:url': canonical,
    'og:type': pathnameIncludesArticle(pathname) ? 'article' : 'website',
    'og:site_name': 'Enagás',
    'og:locale': socialLocale,
    'og:image': ogImage,
    'og:image:alt': ogImageAlt,
    'og:image:width': ogImageWidth,
    'og:image:height': ogImageHeight,
    'fb:app_id': '170685936380274',
  };

  Object.entries(socialValues).forEach(([property, content]) => {
    if (!content) return;
    const meta = document.head.querySelector(`meta[property="${property}"]`);
    if (meta) meta.content = content;
    else setHeadMeta({ property, content });
  });

  const twitterValues = {
    'twitter:card': 'summary_large_image',
    'twitter:site': '@enagas',
    'twitter:title': socialTitle,
    'twitter:description': socialDescription,
    'twitter:image': ogImage,
    'twitter:image:alt': ogImageAlt,
  };
  Object.entries(twitterValues).forEach(([name, content]) => {
    if (!content) return;
    const meta = document.head.querySelector(`meta[name="${name}"]`);
    if (meta) meta.content = content;
    else setHeadMeta({ name, content });
  });

  document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach((link) => link.remove());
  const alternateEs = getMetadata('alternateEs', document);
  const alternateEn = getMetadata('alternateEn', document);
  if (alternateEs || alternateEn) {
    [
      ['es', alternateEs],
      ['en', alternateEn],
    ].filter(([, href]) => Boolean(href)).forEach(([hreflang, href]) => {
      const link = document.createElement('link');
      link.rel = 'alternate';
      link.hreflang = hreflang;
      link.href = new URL(href, ENAGAS_ORIGIN).href;
      document.head.append(link);
      if (hreflang === 'es') {
        const xDefault = document.createElement('link');
        xDefault.rel = 'alternate';
        xDefault.hreflang = 'x-default';
        xDefault.href = link.href;
        document.head.append(xDefault);
      }
    });
  } else if (language === 'es') {
    const xDefault = document.createElement('link');
    xDefault.rel = 'alternate';
    xDefault.hreflang = 'x-default';
    xDefault.href = canonical;
    document.head.append(xDefault);
  }

  const customJsonLd = getMetadata('jsonLd', document);
  if (customJsonLd) {
    try {
      addJsonLd(JSON.parse(customJsonLd));
    } catch (error) {
      // Invalid authored JSON-LD is ignored rather than breaking the page.
    }
  }

  const organization = {
    '@type': 'Organization',
    name: 'Enagás',
    url: ENAGAS_AUTHOR_URL,
    description: 'Con más de 50 años de experiencia, Enagás es un referente internacional en el desarrollo, operación y mantenimiento de infraestructuras energéticas.',
    sameAs: SOCIAL_PROFILES,
  };

  const isArticle = pathname.includes('/blog/') && !pathname.endsWith('/blog/')
        && !/\/(page\/\d+|sostenibles|innovadores|comprometidos|proactivos)\/?$/.test(pathname);
  const collectionPage = pathname.includes('/blog/') && !isArticle;
  const authorPage = pathname.includes('/autores/');

  if (authorPage) {
    addJsonLd({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'Enagás',
      url: canonical,
      logo: { '@type': 'ImageObject', url: ENAGAS_LOGO },
      sameAs: SOCIAL_PROFILES,
      description: organization.description,
    });
  } else if (collectionPage) {
    addJsonLd({
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      url: canonical,
      name: h1 || title,
      description,
      inLanguage: language,
      reviewedBy: { '@type': 'Organization', name: 'Enagás' },
    });
  } else if (isArticle) {
    addJsonLd({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      url: canonical,
      name: h1 || title,
      description,
      inLanguage: language,
      reviewedBy: { '@type': 'Organization', name: 'Enagás' },
    });
  } else {
    addJsonLd({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      url: canonical,
      name: h1 || title,
      description,
      inLanguage: language,
      reviewedBy: { '@type': 'Organization', name: 'Enagás' },
    });
  }

  if (isArticle) {
    const blogPosting = {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
      headline: h1 || title,
      inLanguage: language,
      datePublished: publicationDate || undefined,
      dateModified: modifiedDate || publicationDate || undefined,
      author: organization,
      publisher: {
        '@type': 'Organization',
        name: 'Enagás',
        logo: {
          '@type': 'ImageObject', url: ENAGAS_LOGO, width: '520', height: '520',
        },
      },
      description,
    };
    if (ogImage) {
      const imageElement = document.querySelector('main img');
      blogPosting.image = {
        '@type': 'ImageObject',
        url: ogImage,
        width: Number(imageElement?.getAttribute('width')) || undefined,
        height: Number(imageElement?.getAttribute('height')) || undefined,
      };
    }
    addJsonLd(blogPosting);

    const categorySegment = pathname.split('/').filter(Boolean).at(-2);
    const categoryUrl = categorySegment
      ? `${ENAGAS_ORIGIN}/${language}/blog/${categorySegment}/`
      : `${ENAGAS_ORIGIN}/${language}/blog/`;
    addJsonLd({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem', position: 1, name: language === 'en' ? 'Home' : 'Inicio', item: `${ENAGAS_ORIGIN}/${language}/`,
        },
        {
          '@type': 'ListItem', position: 2, name: 'Blog', item: `${ENAGAS_ORIGIN}/${language}/blog/`,
        },
        categorySegment
          ? {
            '@type': 'ListItem', position: 3, name: normalizedMetaText(getMetadata('category', document)) || categorySegment, item: categoryUrl,
          }
          : null,
        { '@type': 'ListItem', position: categorySegment ? 4 : 3, name: h1 || title },
      ].filter(Boolean),
    });
  }
}

/**
 * Decorates the main element.
 * @param {Element} main The main element
 */
// eslint-disable-next-line import/prefer-default-export
export function decorateMain(main) {
  decorateIcons(main);
  buildAutoBlocks(main);
  decorateSections(main);
  decorateBlocks(main);
  decorateButtons(main);
  unwrapStandaloneImages(main);
  main.querySelectorAll('img').forEach((img, index) => {
    if (!img.hasAttribute('width') && img.naturalWidth) img.setAttribute('width', String(img.naturalWidth));
    if (!img.hasAttribute('height') && img.naturalHeight) img.setAttribute('height', String(img.naturalHeight));
    if (!img.hasAttribute('alt')) img.setAttribute('alt', '');
    if (pathnameIncludesArticle(window.location.pathname) && index === 0) {
      img.loading = 'eager';
      img.fetchPriority = 'high';
    } else if (index > 0 && !img.closest('header')) {
      img.loading = 'lazy';
    }
  });
  main.querySelectorAll('iframe').forEach((iframe) => {
    if (!iframe.hasAttribute('loading')) iframe.loading = 'lazy';
  });
}

/**
 * Loads everything needed to get to LCP.
 * @param {Element} doc The container element
 */
async function loadEager(doc) {
  decorateSeo();
  decorateTemplateAndTheme();
  const categories = ['innovadores', 'sostenibles', 'comprometidos', 'proactivos'];
  getMetadata('keywords', doc).split(',').forEach((keyword) => {
    const category = keyword.trim().toLowerCase();
    if (categories.includes(category)) doc.body.classList.add(`keyword-${category}`);
  });
  const main = doc.querySelector('main');
  if (main) {
    decorateMain(main);
    document.body.classList.add('appear');
    await loadSection(main.querySelector('.section'), waitForFirstImage);
  }

  try {
    /* if desktop (proxy for fast connection) or fonts already loaded, load fonts.css */
    if (window.innerWidth >= 900 || sessionStorage.getItem('fonts-loaded')) {
      loadFonts();
    }
  } catch (e) {
    // do nothing
  }
}

/**
 * Loads everything that doesn't need to be delayed.
 * @param {Element} doc The container element
 */
async function loadLazy(doc) {
  loadHeader(doc.querySelector('header'));

  const main = doc.querySelector('main');
  await loadSections(main);

  const { hash } = window.location;
  const element = hash ? doc.getElementById(hash.substring(1)) : false;
  if (hash && element) element.scrollIntoView();

  loadFooter(doc.querySelector('footer'));

  loadCSS(`${window.hlx.codeBasePath}/styles/lazy-styles.css`);
  loadFonts();
}

/**
 * Loads everything that happens a lot later,
 * without impacting the user experience.
 */
function loadDelayed() {
  // eslint-disable-next-line import/no-cycle
  window.setTimeout(() => import('./delayed.js'), 3000);
  // load anything that can be postponed to the latest here
}

async function loadPage() {
  await loadEager(document);
  await loadLazy(document);
  loadDelayed();
}

loadPage();
