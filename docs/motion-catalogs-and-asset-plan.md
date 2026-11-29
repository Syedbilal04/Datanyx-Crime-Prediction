# MotionSites and design catalogs for Datanyx

Research date: 29 November 2026. This follow-up extends [the frontend resource guide](frontend-design-research.md) with prompt catalogs, copyable components, motion-specific resources, and a delivered original asset pack.

## What to use first

**Use 21st.dev for finding actual components, MotionSites for exploring complete motion directions, and our own artwork for Datanyx's identity.** For implementation, prefer a small selection from React Bits, Aceternity, Smooth UI or Fancy Components rather than combining their entire visual systems.

For an existing React/Vite application, a component with inspectable source is usually more predictable than a prompt that reconstructs a complete website. The prompt can describe a compelling direction, but the result still needs adaptation to our routes, data, typography and accessibility requirements.

The comparisons below are editorial recommendations based on public vendor documentation and catalog descriptions. Paid prompts were not purchased, authenticated previews were not unlocked, and no MCP server or skill was installed. Catalog descriptions do not establish that the resulting motion performs well on our target devices.

## MotionSites domains and what they actually offer

Several distinct addresses currently use the MotionSites name. Their public pages are not enough to establish common ownership or shared entitlements. Check the exact domain before signing in or purchasing; do not assume an account on one unlocks another.

| Address | Observed offering | Best use for Datanyx | Important distinction |
|---|---|---|---|
| [motionsites.ai](https://www.motionsites.ai/) | Website prompts, dashboard categories, backgrounds, 3D and an MCP link | Explore a cinematic presentation/hero direction | Its footer identifies Viktor Oddy as operator. This is the domain linked by the researched Motionsites-AI skill repository. |
| [motionsites.ai MCP](https://www.motionsites.ai/mcp) | Agent access to design prompts, code and background media, subject to plan | Retrieve a selected design through a connected tool | Public setup gives `https://studio.motionsites.ai/api/mcp`, with account authorization. Connecting and paid-library access are different things. |
| [motionsites.co](https://motionsites.co/) | Prompt catalog with free/premium filters, live previews and sections | Compare a complete page versus individual hero or interaction ideas | It advertises its own plans and MCP access. Relationship to the other domains was not established. |
| [motionsites.org](https://motionsites.org/) | Site/app prompts, free sections, assets, icons, kits and a skill directory | Discover structured references and related skill repositories | Some public detail pages expose only a prompt excerpt; a “free” listing does not mean anonymous full access. |

### Concrete references inspected

| Reference | What the public page says | What to learn from it | What to change for Datanyx |
|---|---|---|---|
| [Forecast Center](https://motionsites.org/prompts/forecast-center) | Productivity dashboard, sidebar, dark glass styling, carousel/hover/entrance motion; prompt excerpt targets standalone HTML | A dashboard composition can be studied independently of its domain | Use the accepted light theme, real map/list data and React components; a weather screen is not a ready-made incident dashboard. |
| [Data Signal](https://motionsites.org/prompts/data-signal) | SaaS page with navigation, hero, supporting sections and background video; excerpt targets static HTML | Separating a strong hero from explanatory content | Remove generic statistics and unsupported claims. Replace stock background media with our artwork. |
| [MotionSites backgrounds](https://www.motionsites.ai/backgrounds) | Dedicated animated-background catalog | Identify the visual role of an ambient hero layer | Check each asset's rights, file weight and static fallback before use. It is separate from the generated assets delivered here. |

These are reference candidates, not endorsed finished designs. In particular, the inspected prompt excerpts' standalone-HTML instructions conflict with our existing app architecture and need rewriting before use.

### MotionSites Web Builder skill

The [Motionsites-AI repository](https://github.com/Motionsites-AI/claude-skill) describes a workflow that selects a reference, uses its media and techniques, builds in the existing stack, then reviews a screenshot. It also supports producing a prompt instead of code. That is a useful structure for a future Datanyx presentation page.

Its [license](https://raw.githubusercontent.com/Motionsites-AI/claude-skill/main/LICENSE) separates MIT-licensed instructions/scripts from copyrighted example prompts and media. Those examples may be used to build websites under the stated terms; they are not an unrestricted asset collection to resell or redistribute. Our delivered pack does not include downloaded MotionSites media.

Documented Claude Code setup, for future use:

```text
/plugin marketplace add Motionsites-AI/claude-skill
/plugin install motionsites-web-builder@motionsites
```

These are reference commands, not an installation performed here. For another client, inspect the package structure and client support before copying files. Keep our project guardrails and accepted design direction in force.

## 21st.dev in more detail

[21st.dev](https://21st.dev/) is a component and design-resource catalog with copyable prompts, themes and templates. It is closer to “find an implementation and adapt it” than a pure screenshot inspiration board.

The [current MCP documentation](https://21st.dev/mcp) distinguishes searching/installing components from generating variants with 21st AI. It also documents exploration, build and review skills, and says the older Magic MCP name now routes to 21st MCP. Search, code retrieval and AI generation have different access or credit rules; verify the current account plan before relying on bulk retrieval.

The [changelog](https://21st.dev/changelog) describes source-repository and license links for indexed components, registry prompts that include install information, and a separate Remotion-oriented video catalog. A video block is not automatically a website animation component.

### Recommended workflow

1. Search a specific role: `map sidebar`, `filter toolbar`, `resizable panel`, `evidence timeline`, `command menu`, or `editorial hero`.
2. Open the real demo and source. Check keyboard behavior, mobile layout, dependencies, licensing and whether it assumes Next.js or TypeScript.
3. Save the source URL, author, license and chosen version alongside the implementation decision.
4. Adapt one component to our JSX conventions and tokens. Keep data access in the existing client/hooks.
5. Replace any demo imagery with our local assets. Remove fabricated metrics, publisher claims and simulated live events.
6. Verify the integrated component before spreading its styling across other screens.

This is a proposed workflow, not a claim that any search result was imported. No community code has been copied into the application in this change.

### Agent integration reference

The public MCP page documents the `@21st-dev/cli` package, browser login via `21st login`, component search/add commands, and `npx @21st-dev/cli install-skill`. The server endpoint is `https://21st.dev/api/mcp`; authentication depends on the client. Use the page's current client-specific instructions rather than pasting an old Magic configuration from a tutorial. [Source](https://21st.dev/mcp).

Do not publish the project theme or components merely because the CLI offers publishing commands. Catalog browsing and local implementation do not require publication.

## Similar resources worth exploring

“Code” below means the site provides component/source-oriented material. It does not guarantee compatibility with this project without adaptation. Effort is a qualitative estimate.

| Resource | What you get | Best role | Fit and adoption cost |
|---|---|---|---|
| [React Bits](https://reactbits.dev/) | Animated component source with JS/TS and CSS/Tailwind choices | Signature text, background or interactive visual | Strong fit; low–medium for a selected component, higher for GPU effects |
| [Aceternity catalog](https://ui.aceternity.com/ai-recommendations) | Component descriptions, dependencies and registry installation paths | Hero, navigation and presentation interactions | Strong source-discovery option; review free/Pro distinctions and adapt TypeScript/framework assumptions |
| [Smooth UI](https://smoothui.dev/) | Animated React primitives, components, blocks and templates | Restrained product motion and selected page sections | Promising React/Tailwind fit; verify the chosen component and primitive foundation |
| [Fancy Components](https://www.fancycomponents.dev/docs/introduction) | Free/open-source React microinteractions | An isolated, distinctive interaction | Good experimental source; medium effort to make an effect purposeful and accessible |
| [UI Layouts](https://www.ui-layouts.com/) | Copyable components, effects, blocks and design tools | Unusual layouts or a single signature transition | Use the hyphenated domain; inspect each block and its dependencies |
| [Kokonut UI](https://kokonutui.com/) | React/Tailwind/Motion components and registry access | Selected controls, cards and feedback patterns | Current catalog includes many AI/chat patterns; choose only what serves our product |
| [Tailark](https://tailark.com/) | shadcn marketing blocks, pages and illustrations | A coherent public-facing layout | Next.js is part of its stated stack; check image, link and routing imports for Vite |
| [coss ui](https://coss.com/ui) | Base UI/Tailwind React controls with source | Accessible form, menu and selection foundations | Strong operational-UI candidate; Origin UI redirected here during research |
| [Uiverse](https://uiverse.io/) | Community interface elements in several code/design forms | Small buttons, toggles and loading patterns | Broad source of ideas; normalize styling and review accessibility before reuse |
| [Hover.dev](https://www.hover.dev/) | React/Tailwind/Motion components and templates | Small interactive cards or a presentation effect | Low–medium per component; distinguish free access from paid offerings |
| [Animata](https://www.animata.design/) | Copyable animated React components | Background, card, text and disclosure experiments | Good discovery source; no need to introduce effects throughout the dashboard |
| [Paper Shaders](https://shaders.paper.design/) | React shader effects and image filters | An optional lens or glass treatment around decorative imagery | Medium; needs runtime/performance checks and a static fallback |
| [shadcn registry directory](https://ui.shadcn.com/docs/directory) | Discovery across component registries | Find a maintained source for a specific missing interaction | Better for continuing research than trying to install every library |
| [Aura](https://www.aura.build/html-landing-page-builder) | Prompt/template/reference-driven page design and code export | Explore a complete visual composition | Vendor documentation describes HTML/Tailwind/JS output; React integration still requires review |

Aura's [indexed FAQ](https://www.aura.build/learn/faq) describes visual editing and exports, but direct page extraction returned no readable content in this session. Treat the exact plan/export workflow as requiring verification in the product before purchase.

Additional choices already covered in [the earlier guide](frontend-design-research.md) include Magic UI, Cult UI, Motion Primitives, Animate UI, Shadcnblocks, v0, Figma Make, Subframe, Framer, Webflow, Spline and Unicorn Studio. These are complementary tools, not all direct competitors to MotionSites.

### Corrections to common resource lists

- `ui-layouts.com` is the working UI Layouts site inspected here. The unhyphenated `uilayouts.com` redirected to an expired-domain page.
- `originui.com` redirected to coss ui; use the current documentation when evaluating it.
- `promptui.com` displayed a parked-domain page. The separate [promptui.co](https://www.promptui.co/) advertises a broader business app/marketing service, not the same kind of copyable component catalog.
- MotionSites prompt/code access, MotionSites background media, and MotionSites skill licensing are separate questions.
- A free underlying component license and a paid catalog's retrieval allowance are also separate questions.

## Ranked approach for this project

| Priority | Choice | Concrete next use |
|---|---|---|
| First | 21st.dev plus direct component-library sources | Shortlist a filter toolbar, sheet and list/detail pattern |
| First | Original Civic Atlas assets delivered below | Give the explanation/presentation surfaces a consistent identity |
| Next | Motion with the existing React/Tailwind code | Refine selection, disclosure and state transitions |
| Next | MotionSites reference or Web Builder skill | Plan a memorable introductory page if it serves the demo |
| Optional | Paper Shaders or Unicorn Studio | A single isolated effect with a static artwork fallback |
| Later | Another full-site builder | Only if its visual workflow saves enough work to justify adaptation |

Do not buy multiple memberships before selecting actual references. Start with inspectable/free material, identify a specific gated design that fills a real gap, and only then consider the corresponding plan. This research made no purchases.

## Original asset direction and deliverables

The collection is **Civic Atlas**: tactile ivory-paper terrain, translucent cobalt glass and restrained architectural forms. It fits the light civic direction while adding a recognizable visual language for explanation and presentation.

| Asset | Intended surface | Delivery |
|---|---|---|
| Civic Atlas hero | Introductory composition or presentation cover | Wide PNG original, WebP, AVIF, JPEG and smaller WebP |
| Evidence panel | Methodology/evidence explanation | Opaque square PNG original, WebP, AVIF, JPEG and smaller WebP |
| Evidence lens | Optional compositing experiment | Transparent PNG, WebP and AVIF plus smaller WebP; fine alpha fringes remain, so prefer the opaque panel for deployment |
| Civic Atlas portrait | Mobile intro, portrait slide or supporting cover | Portrait PNG original, WebP, AVIF, JPEG and smaller WebP |
| Contour field | Lightweight background accent | Original editable SVG paths |

The artwork contains fictional terrain and abstract buildings. It is not a map of Telangana, a risk estimate, a news photograph or evidence. Text, statistics and labels should be separate HTML or slide text.

Files live in [presentation/assets/datanyx-v1](../presentation/assets/datanyx-v1/README.md). The pack includes an [HTML gallery](../presentation/assets/datanyx-v1/preview.html), a [machine-readable manifest](../presentation/assets/datanyx-v1/manifest.json), saved prompts and a reproducible format-export script. PNGs are masters; smaller WebP/AVIF files are intended for web delivery.

No GLB model, Lottie file or video is implied by a 3D-looking raster. The SVG is a separately authored vector companion, not an automatic vectorization of the illustration. The gallery includes a small CSS hover demonstration; the artwork itself is static.

## Prompt for combining a selected reference with our assets

```text
Use the selected reference for composition and interaction principles.
Build an original Datanyx interface in the existing React/Vite JSX project.
Follow CLAUDE.md, the accepted light civic theme and the frontend conventions.

Use our Civic Atlas assets from presentation/assets/datanyx-v1:
- civic-atlas-hero for the introductory visual
- evidence-panel for the methodology explanation
- civic-atlas-portrait for a portrait presentation surface
- contour-field.svg as a restrained decorative accent

Use responsive formats from manifest.json. Keep real text, numbers and controls
in HTML. Do not treat the decorative terrain as actual geography or place
incident markers on it. Keep the real Leaflet map separate and data-driven.

Translate any standalone-HTML or Next.js instructions in the reference into
our existing structure. Reuse the API client, hooks and components. Preserve
loading, empty, error, keyboard and reduced-motion states. Review the selected
source license and dependencies before importing code. Show the actual result
at desktop and mobile sizes, and report any remaining integration limitations.
```

## Integration boundary

The assets and research are ready for design selection and local use. The application has not been redesigned or connected to external design services. Workstream A can copy selected delivery files into an approved public-assets directory when implementing a screen; keep the originals and manifest as the source collection.
