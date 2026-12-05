# Website Publik

**Module ID:** `public-site`

Owns the public homepage, public template shell, navigation shell, static information pages, and legal pages.

## Runtime entry points

- `src/app/page.tsx`
- `public/template.html`
- `public/pages/home.html`
- `public/css/styles.css`

## Boundary

The shell composes independently registered client modules. Business-specific state and API calls belong to their owning modules, not the public-site shell. Core Platform remains a protected dependency. The `Category` data model is shared with Content Publishing and News Publishing; runtime disable eligibility checks those consumers before allowing this module to be disabled.
