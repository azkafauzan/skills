# DESIGN.md format, condensed

Offline summary of https://github.com/google-labs-code/design.md (`docs/spec.md`, version `alpha`). The CLI's `spec` command wins if they differ.

## Tokens

YAML front matter and/or fenced `yaml` blocks inside sections; all are merged. A top-level key defined twice is an error.

```yaml
version: alpha # optional
name: <string>
description: <string> # optional
omitted: [spacing, { section: rounded, reason: "..." }] # optional
colors: { <name>: <Color>, <group>: { <name>: <Color> } }
typography:
  {
    <name>:
      {
        fontFamily,
        fontSize,
        fontWeight,
        lineHeight,
        letterSpacing,
        fontFeature,
        fontVariation,
      },
  }
rounded: { <level>: <Dimension> }
spacing: { <level>: <Dimension | number> }
motion:
  { <name>: { duration: "100ms", delay: "0ms", timingFunction: ease-out } }
components:
  <name>:
    {
      backgroundColor,
      textColor,
      typography,
      rounded,
      padding,
      size,
      height,
      width,
    }
```

- Color: any CSS color. Dimension: `px`, `em`, or `rem`. Duration: `ms`.
- Reference: `"{colors.primary}"`. Outside `components`, it must point to a single value, not a group.
- `colors`, `typography`, `rounded`, `spacing` allow nested groups (`light`, `dark`, `sm`, `lg`).
- Variants are separate components: `button-primary`, `button-primary-hover`.
- At least a `primary` color should exist.

## Sections (`##`, in this order, each optional)

1. Overview (Brand & Style)
2. Colors
3. Typography
4. Layout (Layout & Spacing)
5. Elevation & Depth (Elevation)
6. Shapes
7. Motion & Micro-interaction (Motion)
8. Voice & Content Strategy (prose only)
9. Components
10. Do's and Don'ts

Unknown sections are preserved. A duplicate heading is an error.

## External references

An inline code span `@path/file.ext#fragment` in prose, resolved from the DESIGN.md directory. Leaving that directory is an error.

## Main lint findings

`broken-ref` (error), `contrast-ratio` below 4.5:1, `missing-primary`, `orphaned-tokens`, `missing-typography`, `section-order`, `unknown-key` (warnings).
