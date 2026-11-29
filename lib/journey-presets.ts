import { newBlock, newId, type Block, type BlockType, type Design } from './builder';
import type { Step, Trigger } from './journeys';

const b = (type: BlockType, p: Record<string, string> = {}): Block => ({ ...newBlock(type), p: { ...newBlock(type).p, ...p } });
const mail = (heading: string, body: string, button?: string): Design => ({ blocks: [b('logo'), b('heading', { text: heading }), b('text', { text: body }), ...(button ? [b('button', { label: button })] : [])] });
const id = () => 's' + newId();

type Email = { key: string; subject: string; design: Design };
export type Preset = { name: string; description: string; trigger: Trigger; emails: Email[]; build: (tpl: Record<string, string>) => Step[] };

export const PRESETS: Record<string, Preset> = {
  welcome: {
    name: 'Welcome series', description: 'Welcome email on sign-up, then a follow-up two days later.', trigger: { type: 'signup' },
    emails: [
      { key: 'w1', subject: 'Welcome to {{brand}}', design: mail('Welcome, {{first_name}}!', 'Thanks for joining {{brand}}. Here is what to expect from us.', 'Get started') },
      { key: 'w2', subject: 'A few things to try', design: mail('Getting the most from {{brand}}', 'Here are a few ideas to get you started. Just reply if you have any questions.', 'See more') },
    ],
    build: (t) => [{ id: id(), type: 'email', template_id: t.w1 }, { id: id(), type: 'wait', amount: 2, unit: 'days' }, { id: id(), type: 'email', template_id: t.w2 }],
  },
  reengage: {
    name: 'Win back inactive contacts', description: 'For contacts tagged "inactive": one email, wait 3 days, then clean up or mark as sunset.', trigger: { type: 'tag', value: 'inactive' },
    emails: [{ key: 'r1', subject: 'We miss you, {{first_name}}', design: mail('Still want to hear from us?', 'It has been a while. Click below if you would like to keep getting {{brand}} emails.', 'Yes, keep me subscribed') }],
    build: (t) => { const clean = id(), end = id(), sunset = id(); return [
      { id: id(), type: 'email', template_id: t.r1 }, { id: id(), type: 'wait', amount: 3, unit: 'days' },
      { id: id(), type: 'branch', cond: 'clicked_last', yes: clean, no: sunset },
      { id: clean, type: 'tag', action: 'remove', tag: 'inactive' }, { id: end, type: 'end' }, { id: sunset, type: 'tag', action: 'add', tag: 'sunset' }]; },
  },
  thanks: {
    name: 'Thank you + review request', description: 'On an "order.completed" event: thank-you now, review request a week later.', trigger: { type: 'event', value: 'order.completed' },
    emails: [
      { key: 't1', subject: 'Thank you for your order', design: mail('Thank you, {{first_name}}', 'We really appreciate your order from {{brand}}.') },
      { key: 't2', subject: 'How did we do?', design: mail('How was it?', 'We would love to hear what you thought.', 'Leave a review') },
    ],
    build: (t) => [{ id: id(), type: 'email', template_id: t.t1 }, { id: id(), type: 'wait', amount: 7, unit: 'days' }, { id: id(), type: 'email', template_id: t.t2 }],
  },
  cart: {
    name: 'Abandoned cart reminder', description: 'On a "cart.abandoned" event: reminder after 1 hour, second nudge a day later if they did not click.', trigger: { type: 'event', value: 'cart.abandoned' },
    emails: [
      { key: 'c1', subject: 'You left something behind', design: mail('Still thinking it over?', 'Your basket at {{brand}} is waiting for you.', 'Return to basket') },
      { key: 'c2', subject: 'Last reminder', design: mail('Your basket is about to expire', 'Complete your order before it is gone.', 'Complete my order') },
    ],
    build: (t) => { const end = id(); return [
      { id: id(), type: 'wait', amount: 1, unit: 'hours' }, { id: id(), type: 'email', template_id: t.c1 }, { id: id(), type: 'wait', amount: 1, unit: 'days' },
      { id: id(), type: 'branch', cond: 'clicked_last', yes: 'end', no: 'next' }, { id: end, type: 'email', template_id: t.c2 }]; },
  },
};
