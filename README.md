# Cropora website — cropora.in

Static website (HTML + CSS + JavaScript, no build step). Open `index.html` in a browser to view it.

## Pages
- `index.html` — Home: hero with a 3D rotating pack display, story, Crop-to-Kitchen journey, products (flip cards), pack range, why us, wholesale, wellness blog preview, enquiry form
- `blog.html` — Spice Journal tab: theme tabs that recolour the page, featured story, story pages (`blog.html?post=<slug>`)
- `admin/` — the story editor

## Spice Journal (blog): writing stories
Stories are stored in `content/blog.json` and written with the editor at **cropora.in/admin/** (Sveltia CMS).

1. After the site is on GitHub, open `admin/config.yml` and set `repo:` to `your-username/your-repo-name`.
2. Go to `https://cropora.in/admin/` → **Sign In Using Access Token** → follow the link it shows to create a GitHub token → paste it.
3. Click **Stories** → **Add Story**. Fill in title, web address (slug), **theme**, date, cover photo, summary and the story itself → **Save**.
4. The editor saves to GitHub; the website updates within a minute or two.

Themes (each recolours the journal page and its cards): Spices & Health · Nutrition Basics · Daily Lifestyle · Kitchen Recipes · Sleep & Stress.
Tick **Draft** to hide a story, or **Feature** to pin it at the top.
To add or rename a theme, update `THEMES` in `assets/js/blog.js`, the colours in `assets/css/style.css` (search "Spice Journal themes") and the options in `admin/config.yml`.

## Settings — edit `assets/js/config.js`
| Setting | What to put |
|---|---|
| `whatsapp` | WhatsApp Business number, digits only with country code, e.g. `919876543210`. The floating WhatsApp button appears once this is set. |
| `salesEmail`, `supportEmail` | Already set to sales@cropora.in and wecare@cropora.in |
| `address` | Shown in the footer |
| `instagram`, `facebook`, `youtube` | Optional profile links |

## Products
Product names, local names and uses are in the `PRODUCTS` list at the top of `assets/js/main.js`.
To add a product, add an entry there and a close-up seed photo at `assets/img/seed-<id>.jpg`.

## Enquiry form
There is no server: the form opens WhatsApp (or the visitor's email app, addressed to sales@cropora.in) with the enquiry already written.

## Publish on GitHub Pages with cropora.in
1. Push this folder to a GitHub repository.
2. Repository → Settings → Pages → Source: *Deploy from a branch* → `main` / root.
3. The `CNAME` file already contains `cropora.in`.
4. At your domain registrar, add DNS records:
   - `A` records for `@` → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - `CNAME` record for `www` → `<your-github-username>.github.io`
5. Back in Settings → Pages, tick **Enforce HTTPS** once the certificate is ready.
