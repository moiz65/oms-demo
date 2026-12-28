import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import pool from '../config/database.js'
import { createCategory, getPublicMenu, updateCategory } from './catalog.service.js'

test('category banner icons are saved, exposed in the menu and preserved on other edits', async (t) => {
  let row
  t.mock.method(pool, 'query', async (sql, params = {}) => {
    if (sql.includes('INSERT INTO categories') || sql.includes('UPDATE categories')) {
      row = {
        id: params.id, name: params.name, slug: params.slug, image: params.image,
        banner_icon: params.bannerIcon, banner_icon_image: params.bannerIconImage,
        banner_layout: params.bannerLayout,
        sort_order: params.sortOrder, is_visible: params.isVisible,
        branch_id: params.branchId, branch_ids: params.branchIds,
      }
      return [{ affectedRows: 1 }]
    }
    if (sql.includes('SELECT * FROM categories')) return [row ? [row] : []]
    if (sql.includes('FROM categories c')) return [row ? [row] : []]
    if (sql.includes('FROM products p') || sql.includes('FROM addons') ||
        sql.includes('FROM drinks') || sql.includes('FROM tax_codes') || sql.includes('FROM discounts')) return [[]]
    throw new Error(`Unexpected query: ${sql}`)
  })

  const created = await createCategory({ id: 'cat1', name: 'Pizza' })
  assert.equal(created.bannerIcon, '')
  assert.equal(created.bannerIconImage, '')
  assert.equal(created.bannerLayout, null)
  await updateCategory('cat1', {
    bannerIcon: 'pizza', bannerIconImage: '/uploads/icon.png', image: '/uploads/banner.png',
    bannerLayout: { showLabel: false, showName: false, showDescription: false, showCount: false, showIcon: false, mobileHeight: 180, desktopHeight: 300 },
  })
  const edited = await updateCategory('cat1', { name: 'Pizza and more' })
  assert.equal(edited.bannerIcon, 'pizza')
  assert.equal(edited.bannerIconImage, '/uploads/icon.png')
  assert.equal(edited.image, '/uploads/banner.png')
  assert.deepEqual(edited.bannerLayout, {
    showLabel: false, showName: false, showDescription: false, showCount: false, showIcon: false, mobileHeight: 180, desktopHeight: 300,
  })
  const menu = await getPublicMenu({ branchId: 'branch' })
  assert.equal(menu.categories[0].bannerIcon, 'pizza')
  assert.equal(menu.categories[0].bannerIconImage, '/uploads/icon.png')
  assert.deepEqual(menu.categories[0].bannerLayout, edited.bannerLayout)
  const cleared = await updateCategory('cat1', { bannerIcon: '', bannerIconImage: '' })
  assert.equal(cleared.bannerIcon, '')
  assert.equal(cleared.bannerIconImage, '')
  assert.equal(cleared.image, '/uploads/banner.png')
  await assert.rejects(updateCategory('cat1', { bannerIcon: 'unknown' }), /Invalid category banner icon/)
  await assert.rejects(updateCategory('cat1', { bannerIconImage: 'javascript:alert(1)' }), /valid image URL/)
  await assert.rejects(updateCategory('cat1', { bannerLayout: { mobileHeight: 79 } }), /between 80 and 800/)
  await assert.rejects(updateCategory('cat1', { bannerLayout: { desktopHeight: 801 } }), /between 80 and 800/)
  await assert.rejects(updateCategory('cat1', { bannerLayout: { showName: 'false' } }), /true or false/)
  const reset = await updateCategory('cat1', { bannerLayout: { mobileHeight: '', desktopHeight: '800' } })
  assert.equal(reset.bannerLayout.mobileHeight, null)
  assert.equal(reset.bannerLayout.desktopHeight, 800)
  assert.equal(reset.bannerLayout.showLabel, true)
})
