<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Rules
- Roles live in `user_roles` (admin, participant, startup_manager); a user may hold several at once. Why: roles are independent attributes, checked via `has_role` in RLS.
- Startup detail route uses id "new" for the create form. Why: one screen for create/edit/view.
- Startup forms and CSV use one additional_info field labeled "מידע נוסף / מה הסטארטאפ צריך?" and a problem field labeled "הבעיה שהסטארטאפ פותר"; legacy market, team, business_model, go_to_market and needs columns stay deprecated and are not written by current forms. Why: preserve older versions and existing data while using one description field.
