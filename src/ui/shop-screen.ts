/** The shop: a card for every part on sale; one tap shows what it does, a second buys. */
import { PARTS, type PartId, type PartKind } from '../data/parts';
import { canBuy, priceOf, type Wallet } from '../game/shop';
import { element } from './dom';
import { BACK_ICON, COIN_ICON } from './icons';
import { NAMES } from './names';
import { partPicture } from './part-picture';
import { onPress } from './press';
import { showPartInfo } from './shop-info';

/** A quick double tap must not buy. */
const GUARD_MS = 400;

/** The columns, from the left; the rows are the tiers. */
const KINDS: readonly PartKind[] = [
  'brick', 'wheel', 'motor', 'battery', 'spring', 'wing', 'bumper', 'rocket',
];

export interface ShopScreen {
  /** Shows what can be bought with this wallet. */
  show(wallet: Wallet): void;
  /** Forgets the selected card. */
  close(): void;
}

interface Card {
  id: PartId;
  card: HTMLElement;
  pick: HTMLButtonElement;
  buy: HTMLButtonElement;
  owned: HTMLElement;
}

function nameTag(id: PartId): HTMLElement {
  const tag = document.createElement('span');
  tag.className = 'name';
  tag.textContent = NAMES[id];
  return tag;
}

/** A coin and a number. */
function priceTag(price: number): HTMLElement {
  const tag = document.createElement('span');
  tag.className = 'price';
  tag.innerHTML = COIN_ICON;
  tag.append(String(price));
  return tag;
}

export function createShopScreen(onBuy: (id: PartId) => void, onBack: () => void): ShopScreen {
  const grid = element('#shop-cards');
  const coins = element('#shop-coins');
  const back = element<HTMLButtonElement>('#shop-back');
  back.innerHTML = BACK_ICON;
  onPress(back, onBack);

  let wallet: Wallet = { coins: 0, owned: {} };
  let selected: PartId | null = null;
  /** Presses on the buy button that started before this don't count. */
  let armedAt = 0;

  const ids = (Object.keys(PARTS) as PartId[]).filter((id) => priceOf(id) !== null);
  const cards = ids.map((id): Card => {
    const { kind, tier } = PARTS[id];
    const column = KINDS.indexOf(kind);
    const row = Math.max(tier, 1);
    const price = priceOf(id)!;
    const card = document.createElement('div');
    card.className = 'card';
    card.dataset.shop = id;
    card.dataset.price = String(price);
    // A narrow window has four columns, the kinds in two bands.
    for (const [name, value] of [
      ['--col', column + 1],
      ['--row', row],
      ['--narrow-col', (column % 4) + 1],
      ['--narrow-row', Math.floor(column / 4) * 3 + row],
    ] as const) {
      card.style.setProperty(name, String(value));
    }

    const pick = document.createElement('button');
    pick.type = 'button';
    pick.className = 'pick';
    const owned = document.createElement('span');
    owned.className = 'owned';
    const picture = document.createElement('span');
    picture.className = 'picture';
    const canvas = partPicture(id, 96, 80);
    // The style sheet sizes it by the window.
    canvas.removeAttribute('style');
    picture.append(canvas);
    // The count stays beside the picture, so it can't meet the name or the price.
    const middle = document.createElement('span');
    middle.className = 'middle';
    middle.append(picture, owned);
    pick.append(nameTag(id), middle, priceTag(price));

    const buy = document.createElement('button');
    buy.type = 'button';
    buy.dataset.buy = '';
    buy.setAttribute('aria-label', `Buy ${NAMES[id]} for ${price} coins`);
    // The name shows here only where the button covers that of the card.
    buy.append(nameTag(id), priceTag(price));

    card.append(pick, buy);
    grid.append(card);
    onPress(pick, () => {
      if (selected === id) return;
      selected = id;
      armedAt = performance.now() + GUARD_MS;
      update();
    });
    onPress(buy, (startedAt) => {
      if (selected !== id || startedAt < armedAt || !canBuy(wallet, id)) return;
      armedAt = performance.now() + GUARD_MS;
      onBuy(id);
    });
    return { id, card, pick, buy, owned };
  });

  function update(): void {
    coins.dataset.value = String(wallet.coins);
    coins.setAttribute('aria-label', `Coins: ${wallet.coins}`);
    element('#shop-coins .value').textContent = String(wallet.coins);
    showPartInfo(selected, wallet.owned);
    for (const { id, card, pick, buy, owned } of cards) {
      const count = wallet.owned[id] ?? 0;
      const refused = !canBuy(wallet, id);
      card.dataset.owned = String(count);
      // Not `aria-disabled`: that would call the working button inside disabled too.
      card.dataset.refused = String(refused);
      card.toggleAttribute('data-selected', selected === id);
      pick.setAttribute(
        'aria-label',
        `${NAMES[id]}, ${priceOf(id)} coins, ${count} owned${refused ? ", can't be bought now" : ''}`,
      );
      owned.textContent = String(count);
      buy.hidden = selected !== id || refused;
    }
  }

  element('#shop-coins .icon').innerHTML = COIN_ICON;
  // With nothing to scroll, a sliding finger must still not be taken as a gesture.
  grid.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

  return {
    show(next) {
      wallet = next;
      update();
    },
    close() {
      selected = null;
      update();
    },
  };
}
