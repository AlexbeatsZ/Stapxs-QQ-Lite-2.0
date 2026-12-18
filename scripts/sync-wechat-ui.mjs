// Refresh reviewed Akasha frontend code. Read both projects' docs/design before
// running this script; protocol-specific sending, account state and database
// reconciliation never belong to this shared presentation layer.
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';
async function main() {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const source = process.argv[2];
    if (!source)
        throw new Error('Usage: node scripts/sync-wechat-ui.mjs <Akasha frontend/static directory>');
    const target = path.join(root, 'src/renderer/src/simple/shared');
    const publicAssets = path.join(root, 'src/renderer/public/licenses');
    await mkdir(target, { recursive: true });
    await mkdir(publicAssets, { recursive: true });
    const banner = 'Reviewed reuse from AlexbeatsZ/Akasha-WeChat frontend/static, 2026-12-05 (shared workspace/composer/viewer).\nRefresh with scripts/sync-wechat-ui.mjs after reviewing both design documents.';
    for (const [name, exports, imports] of [
        ['forwarding', 'createForwarding', ''],
        ['transcript-scroll', 'createTranscriptScroller', ''],
        ['conversation-archive', 'createConversationArchive', ''],
        ['workspace', 'createWorkspaceUI, createChatHeading, createAccountSettings', ''],
        ['avatars', 'createAvatarRenderer', 'import {icon} from \'./icons.js\';\n'],
        ['image-viewer', 'createImageViewer', 'import {setLoadingState,setErrorState} from \'./icons.js\';\n'],
        ['message-groups', 'sameSenderRun', ''],
        ['time', 'formatMessageTime,formatMessageDateTime,dateLabel,createMessageTime', ''],
        ['composer-ui', 'createComposerUI', ''],
        ['file-drop', 'hasExternalFiles, droppedFiles, createFileDrop', ''],
    ]) {
        const code = (await readFile(path.join(source, name + '.js'), 'utf8'))
            .replace(/^if\s*\(typeof module[^\n]*\{\n[\s\S]*?^\}/gm, '')
            .replace(/^if\s*\(typeof module[^\n]*$/gm, '');
        await writeFile(path.join(target, name + '.js'), `/* eslint-disable */\n/* ${banner} */\n${imports}${code}\nexport {${exports}};\n`);
    }
    const html = await readFile(path.join(source, 'index.html'), 'utf8');
    const viewerMarkup = html.slice(html.indexOf('  <dialog id="imageDialog"'), html.indexOf('  <div class="file-drop-overlay"'));
    if (!viewerMarkup.includes('id="imagePreview"')) throw new Error('Review changed viewer markup');
    await writeFile(path.join(target, 'image-viewer.html'), viewerMarkup);
    const composer = await readFile(path.join(source, 'composer.js'), 'utf8');
    const boundary = composer.indexOf('// Native acceptance and database persistence');
    if (boundary < 0)
        throw new Error('Review changed composer source before refreshing');
    await writeFile(path.join(target, 'composer.js'), `/* eslint-disable */\n/* ${banner} */\n` + composer.slice(0, boundary) + '\nexport {createAttachmentReferences, attachmentOccurrences, buildSendPlan, attachmentCompletion, bracketEdit};\n');
    const icons = await readFile(path.join(source, 'icons.js'), 'utf8');
    const mountBoundary = icons.indexOf('function mountIcons(');
    if (mountBoundary < 0)
        throw new Error('Review changed icon source before refreshing');
    await writeFile(path.join(target, 'icons.js'), `/* eslint-disable */\n/* ${banner} */\n` + icons.slice(0, mountBoundary) + '\nexport {materialIconPaths, icon, loadingState, setLoadingState, setControlLoading, errorState, setErrorState, setMessageError};\n');
    let editor = await readFile(path.join(source, 'editor.js'), 'utf8');
    editor = editor.replace('  let completion =', `  const controller = new AbortController();
  const listen = (target, type, callback) => target.addEventListener(type, callback, {signal:controller.signal});
  let completion =`);
    editor = editor.replaceAll('input.addEventListener(', 'listen(input, ')
        .replaceAll('document.addEventListener(', 'listen(input.ownerDocument, ')
        .replace('destroy() {geometry.disconnect();', 'destroy() {controller.abort(); geometry.disconnect();');
    await writeFile(path.join(target, 'editor.js'), `/* eslint-disable */\n/* ${banner}\nVue adapter adds AbortController teardown and exposes the native insertion transaction. */\nimport {attachmentOccurrences, attachmentCompletion, bracketEdit} from './composer.js';\nimport {icon} from './icons.js';\n` + editor + '\nexport {createComposerEditor};\n');
    // The same loader must work in startup, media overlays and settings outside
    // the workspace. Extract its authored geometry once rather than recoloring a
    // generic FontAwesome spinner.
    const motion = postcss.parse(await readFile(path.join(source, 'material.css'), 'utf8'));
    const loader = postcss.root();
    motion.walkRules(rule => {
        // Reduced-motion rules retain their media condition in material.css;
        // flattening one here would disable every QQ loading animation.
        if (rule.selector === '.material-loader-shape' && rule.parent.type !== 'atrule') loader.append(rule.clone());
    });
    motion.walkAtRules('keyframes', rule => {
        if (['md-morph', 'md-rotate'].includes(rule.params)) loader.append(rule.clone());
    });
    loader.walkDecls('animation', decl => { decl.value = decl.value.replace('var(--md-spring)', 'var(--md-spring,cubic-bezier(.2,.8,.2,1.18))'); });
    loader.walkRules(rule => { rule.selector = rule.selector.replaceAll('material-loader-shape', 'md3-loader-shape'); });
    loader.walkAtRules('keyframes', rule => {rule.params = rule.params.replace('md-', 'md3-');});
    loader.walkDecls('animation', decl => {decl.value = decl.value.replaceAll('md-morph', 'md3-morph').replaceAll('md-rotate', 'md3-rotate');});
    await writeFile(path.join(target, 'loader.css'), `/* ${banner}\nSame geometry exported for all application surfaces. */\n` + loader.toString() + '\n@media(prefers-reduced-motion:reduce){.md3-loader-shape{animation:none}}\n');
    for (const [input, output] of [['app.css', 'base.css'], ['material.css', 'material.css'], ['media.css', 'media.css']]) {
        const css = postcss.parse((await readFile(path.join(source, input), 'utf8')).replaceAll('\r\n', '\n'));
        css.walkAtRules('font-face', rule => rule.walkDecls('src', decl => { decl.value = decl.value.replace('/assets/roboto-variable.ttf', './roboto-variable.ttf'); }));
        css.walkRules(rule => {
            if (rule.parent.type === 'atrule' && /keyframes$/.test(rule.parent.name))
                return;
            rule.selectors = rule.selectors.map(selector => {
                const scoped = selector.replace(/:root|\bhtml\b|\bbody\b/g, '.qq-workspace')
                    .replace(/\.app-shell/g, '.qq-workspace').replace(/\.is-chat-open/g, '.has-chat');
                return scoped.startsWith('.qq-workspace') ? scoped : '.qq-workspace ' + scoped;
            });
        });
        await writeFile(path.join(target, output), `/* ${banner}\nOnly selectors are scoped; component values and loader geometry are reused. */\n` + css.toString());
    }
    const errors = postcss.parse(await readFile(path.join(source, 'material.css'), 'utf8'));
    const feedback = postcss.root();
    for (const node of errors.nodes) {
        if (node.type === 'rule' && (node.selector.startsWith('.md-error') || node.nodes.some(decl => decl.prop === '--md-error-container'))) {
            const copy = node.clone();
            copy.selector = copy.selector.replaceAll(':root[data-theme', '.md-error-state[data-theme');
            feedback.append(copy);
        } else if (node.type === 'atrule' && node.name === 'media' && node.toString().includes('--md-error-container')) {
            const copy = node.clone();
            copy.walkRules(rule => {rule.selector = rule.selector.replaceAll(':root[data-theme', '.md-error-state[data-theme');});
            feedback.append(copy);
        }
    }
    await writeFile(path.join(target, 'feedback.css'), `/* ${banner}\nError feedback and tokens reused from the WeChat frontend. */\n` + feedback.toString());
    await copyFile(path.join(source, 'assets/roboto-variable.ttf'), path.join(target, 'roboto-variable.ttf'));
    for (const name of ['material-icons-license.txt', 'roboto-ofl.txt'])
        await copyFile(path.join(source, 'assets', name), path.join(publicAssets, name));
    await writeFile(path.join(publicAssets, 'wechat-ui-notice.txt'), 'Frontend components reused from AlexbeatsZ/Akasha-WeChat (AGPL-3.0).\nGoogle Material Icons Round: Copyright Google LLC, Apache License 2.0.\nRoboto: Copyright 2025 The Roboto Project Authors, SIL Open Font License 1.1.\nMaterial Expressive loader: Akasha authored web polygon geometry and animation.\n');
    process.stdout.write('Refreshed Akasha composer, editor, styles, expressive loader, icons and font\n');
}
main().catch(error => { process.stderr.write(String(error) + '\n'); process.exitCode = 1; });
