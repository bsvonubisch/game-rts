// Use the same visible controls and native popovers as a player.
export async function useTool(page, selector, option) {
  const item = page.locator(selector);
  if (
    (await item.evaluate((el) => !!el.closest(".dev-bar"))) &&
    (await page.locator('#dev-toggle[aria-expanded="false"]').count())
  )
    await page.click("#dev-toggle");
  if (!(await item.isVisible())) {
    const menu = await item.evaluate((el) => el.closest("[popover]")?.id);
    if (menu)
      await page
        .locator(
          '[popovertarget="' + menu + '"]:not([popovertargetaction="hide"])',
        )
        .click();
  }
  if (option !== undefined) await item.selectOption(option);
  else await item.click();
}
