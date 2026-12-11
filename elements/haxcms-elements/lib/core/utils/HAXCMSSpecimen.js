/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * The Specimen page Theme Preview can show in place of the page: every kind
 * of writing a site holds over its life (heading levels, required and
 * optional reading lists, nested lists, quotes, call outs, a palette-colored
 * heading, terms, a table, code), built only from HTML primitives and the
 * DDD attributes an author sets in HAX. A theme, design system and palette
 * are judged on it, not on one page of the site's own content.
 * It is shown, never saved: the site builder draws it in the theme while
 * store.themePreviewSpecimen is on and nobody is editing, and the page's own
 * content stays in store.activeItemContent the whole time.
 */
export const SPECIMEN_HTML = `
<p>This is a standard page. It holds every kind of writing a site uses over its life, built only from plain HTML, so you can judge a theme, design system and palette on what you will write, not on one page of it.</p>
<h2>Heading level 2: a unit or major section</h2>
<p>Body text sets the reading rhythm. It has <strong>strong emphasis</strong>, <em>light emphasis</em>, <a href="https://haxtheweb.org">a link to another site</a>, <code>inline code</code>, and <abbr title="Universal Design for Learning">UDL</abbr> as an abbreviation. A second sentence shows how lines wrap and how long a line runs before it breaks.</p>
<h3>Heading level 3: a lesson</h3>
<h4>Heading level 4: a topic inside a lesson</h4>
<h5>Heading level 5: a detail</h5>
<h6>Heading level 6: the smallest heading</h6>
<h2>Required readings</h2>
<ol>
<li>Chapter 1, "What the web is made of", pages 1 to 24</li>
<li>Chapter 2, "Structure before style", pages 25 to 51
<ol>
<li>Section 2.1, headings and landmarks</li>
<li>Section 2.2, lists and when to use them</li>
</ol>
</li>
<li>The course syllabus, all of it</li>
</ol>
<h2>Optional readings</h2>
<ul>
<li>A short history of hypertext</li>
<li>Design systems in practice
<ul>
<li>How large organizations share one look</li>
<li>Tokens: naming color, type and space
<ul>
<li>A third level, for the outline-minded</li>
</ul>
</li>
</ul>
</li>
<li>Accessibility for everyone who writes</li>
</ul>
<h2 data-primary="palette-3">A heading colored from the active palette</h2>
<p>This heading uses palette color 3. Switch the palette and it changes with the bullets and accents, while body text stays easy to read.</p>
<blockquote>
<p>Quotes sit apart from your own words, with an accent edge that comes from the palette.</p>
</blockquote>
<p data-design-treatment="vert">A paragraph with an accent line: a light way to call something out.</p>
<p data-accent="1" data-padding="m">A paragraph on an accent band: a stronger call out for something students should not miss.</p>
<h3 data-instructional-action="read">An instructional heading: read this next</h3>
<p>Instructional headings carry an icon for the kind of action, colored from the palette.</p>
<hr>
<h2>Terms and definitions</h2>
<dl>
<dt>Theme</dt>
<dd>The layout: where the menu, header and page regions go.</dd>
<dt>Design system</dt>
<dd>The look and feel of every block: color roles, type, corners and density.</dd>
<dt>Palette</dt>
<dd>The accent colors on top: bullets, heading accents and quote edges.</dd>
</dl>
<h2>A table</h2>
<table>
<caption>Weekly schedule</caption>
<thead><tr><th scope="col">Week</th><th scope="col">Topic</th><th scope="col">Due</th></tr></thead>
<tbody>
<tr><td>1</td><td>Structure</td><td>Reading response</td></tr>
<tr><td>2</td><td>Style</td><td>Lab 1</td></tr>
<tr><td>3</td><td>Behavior</td><td>Project proposal</td></tr>
</tbody>
</table>
<h2>Code</h2>
<pre><code>&lt;ul&gt;
  &lt;li&gt;Lists are made of items&lt;/li&gt;
&lt;/ul&gt;</code></pre>
`;

/**
 * What a theme draws for the page: the Specimen while Theme Preview asks for
 * it and nobody is editing, otherwise the page itself. Every place that
 * fills a theme with the page goes through this, so a theme swapped in
 * during Theme Preview gets the Specimen too.
 * @param {String} pageHTML the page's own content
 * @param {Object} siteStore the HAXcms store
 * @returns {String}
 */
export function pageOrSpecimen(pageHTML, siteStore) {
  return siteStore && siteStore.themePreviewSpecimen && !siteStore.editMode
    ? SPECIMEN_HTML
    : pageHTML;
}
