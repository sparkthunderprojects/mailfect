import { newBlock, type Block, type BlockType, type Design } from './builder';

const b = (type: BlockType, p: Record<string, string> = {}, show_tag?: string): Block => ({ ...newBlock(type), p: { ...newBlock(type).p, ...p }, ...(show_tag ? { show_tag } : {}) });

export const STARTERS: Record<string, { name: string; description: string; subject: string; build: () => Design }> = {
  blank: { name: 'Blank', description: 'Start from nothing.', subject: 'Subject', build: () => ({ blocks: [b('logo'), b('text', { text: 'Start writing…' })] }) },
  newsletter: { name: 'Newsletter', description: 'Intro, two stories, a button.', subject: 'This month at {{brand}}', build: () => ({ blocks: [
    b('logo'), b('heading', { text: 'This month at {{brand}}' }), b('text', { text: 'Hi {{first_name}},\n\nHere is what we have been up to, and what is coming next.' }),
    b('image'), b('columns', { left_title: 'Story one', left_text: 'A short summary of the first story.', right_title: 'Story two', right_text: 'A short summary of the second story.' }),
    b('button', { label: 'Read more' }), b('divider'), b('social') ] }) },
  announcement: { name: 'Announcement', description: 'One big message with a call to action.', subject: 'Big news from {{brand}}', build: () => ({ blocks: [
    b('logo'), b('image'), b('heading', { text: 'Big news', align: 'center' }), b('text', { text: 'Tell people what is happening and why it matters to them.', align: 'center' }), b('button', { label: 'Find out more' }), b('spacer') ] }) },
  product: { name: 'Product launch', description: 'Feature a product with a buy button.', subject: 'Now available: our newest', build: () => ({ blocks: [
    b('logo'), b('heading', { text: 'Meet the newest arrival', align: 'center' }), b('product'), b('text', { text: 'Existing customers get early access.', align: 'center' }, 'customer'), b('divider'), b('social') ] }) },
  welcome: { name: 'Welcome', description: 'A friendly hello for new subscribers.', subject: 'Welcome to {{brand}}', build: () => ({ blocks: [
    b('logo'), b('heading', { text: 'Welcome, {{first_name}}!', align: 'center' }), b('text', { text: 'Thanks for joining {{brand}}. Here is what to expect from us.', align: 'center' }), b('button', { label: 'Get started' }), b('social') ] }) },
  blog: { name: 'Blog digest', description: 'Pulls your latest blog posts automatically.', subject: 'Latest from the blog', build: () => ({ blocks: [
    b('logo'), b('heading', { text: 'Latest from the blog' }), b('rss'), b('divider'), b('social') ] }) },
};
