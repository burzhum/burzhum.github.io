# Cutting a section without breaking the rest

Removing the Kestrel case study broke two things that every check still passed:

- **Shared style.** `.acts` lived next to the Kestrel styles, but the footer used it too. The footer went live with no spacing. Before deleting CSS, compare the class names being removed with the markup that stays. A check now measures the gaps between the footer buttons.
- **A lead-in with nothing to lead to.** The sunrise existed to open that section. Without it, it was a screen and a half of empty hills. After a cut, look at the whole page, not only the edited joins.

Also: a sticky layer with `margin-bottom: -100svh` can overhang the end of its parent, because the browser limits it by its margin box. Put it in an absolutely positioned wrapper with a real height instead.
