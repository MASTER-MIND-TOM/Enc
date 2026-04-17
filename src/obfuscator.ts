import JavaScriptObfuscator from 'javascript-obfuscator';

export interface ObfuscationOptions {
  rightClickBlock?: boolean;
  domainLock?: string;
  keyboardBlock?: boolean;
  devtoolsDetection?: boolean;
  selectCopyBlock?: boolean;
  consoleClear?: boolean;
  antiScraping?: boolean;
}

export function obfuscateHtml(html: string, options: ObfuscationOptions): string {
  let scripts: string[] = [];
  let styles: string[] = [];

  // 1. Right Click Block
  if (options.rightClickBlock) {
    scripts.push(`document.addEventListener('contextmenu', event => event.preventDefault());`);
  }

  // 2. Domain Lock
  if (options.domainLock) {
    scripts.push(`
      if (window.location.hostname !== "${options.domainLock}") {
        document.body.innerHTML = "<h1>Unauthorized Domain</h1><p>This content is protected and can only be viewed on ${options.domainLock}</p>";
        throw new Error("Access Denied");
      }
    `);
  }

  // 3. Keyboard Block (F12, Ctrl+U, etc)
  if (options.keyboardBlock) {
    scripts.push(`
      document.onkeydown = function(e) {
        if (e.keyCode == 123) return false;
        if (e.ctrlKey && e.shiftKey && e.keyCode == 'I'.charCodeAt(0)) return false;
        if (e.ctrlKey && e.shiftKey && e.keyCode == 'C'.charCodeAt(0)) return false;
        if (e.ctrlKey && e.shiftKey && e.keyCode == 'J'.charCodeAt(0)) return false;
        if (e.ctrlKey && e.keyCode == 'U'.charCodeAt(0)) return false;
      };
    `);
  }

  // 4. Select/Copy Block
  if (options.selectCopyBlock) {
    styles.push(`* { -webkit-user-select: none; -moz-user-select: none; -ms-user-select: none; user-select: none; }`);
    scripts.push(`document.addEventListener('copy', event => event.preventDefault());`);
    scripts.push(`document.addEventListener('selectstart', event => event.preventDefault());`);
  }

  // 5. Console Clear
  if (options.consoleClear) {
    scripts.push(`
      setInterval(() => {
        console.clear();
      }, 1000);
    `);
  }

  // 6. DevTools Detection
  if (options.devtoolsDetection) {
    scripts.push(`
      (function() {
        var element = new Image();
        Object.defineProperty(element, 'id', {
          get: function() {
            window.location.reload();
          }
        });
        console.log(element);
      })();
      
      setInterval(function() {
        debugger;
      }, 50);
    `);
  }

  // Combine Scripts and styles
  const allScripts = scripts.join('\\n');
  const allStyles = styles.join('\\n');

  // Obfuscate the core logic
  const obfuscatedScript = JavaScriptObfuscator.obfuscate(
    `(function() {
      ${allScripts}
      // Re-inject protection styles
      const style = document.createElement('style');
      style.textContent = \`${allStyles}\`;
      document.head.appendChild(style);
    })();`,
    {
      compact: true,
      controlFlowFlattening: true,
      deadCodeInjection: true,
      debugProtection: true,
      debugProtectionInterval: 4000,
      disableConsoleOutput: true,
      identifierNamesGenerator: 'hexadecimal',
      log: false,
      numbersToExpressions: true,
      renameGlobals: true,
      selfDefending: true,
      stringArray: true,
      stringArrayCallsTransform: true,
      stringArrayEncoding: ['base64'],
      stringArrayIndexShift: true,
      stringArrayRotate: true,
      stringArrayShuffle: true,
      stringArrayWrappersCount: 5,
      stringArrayWrappersChainedCalls: true,
      stringArrayWrappersParametersMaxCount: 5,
      stringArrayWrappersType: 'function',
      stringArrayThreshold: 1,
      transformObjectKeys: true,
      unicodeEscapeSequence: true
    }
  ).getObfuscatedCode();

  // Final HTML Structure like the example provided
  const timestamp = new Date().toISOString().replace('T', ' ').split('.')[0];
  const signature = "VERSION_X_HTMLOBF_PROTECTED";
  
  // Clean original HTML for embedding
  // We'll wrap the original content in a way that it's rendered by the obfuscated script
  const contentBase64 = Buffer.from(html).toString('base64');
  
  const finalObfuscatedBody = JavaScriptObfuscator.obfuscate(
    `
    (function() {
      const content = atob("${contentBase64}");
      document.open();
      document.write(content);
      document.close();
      
      // Protection Script
      ${obfuscatedScript}
    })();
    `,
    {
       compact: true,
       unicodeEscapeSequence: true,
       identifierNamesGenerator: 'mangled'
    }
  ).getObfuscatedCode();

  return `<!--
╔══════════════════════════════════════════════════════════╗
║  🔒 PROTECTED HTML - DO NOT MODIFY THIS HEADER 🔒         ║
║══════════════════════════════════════════════════════════║
║  Obfuscated By: @HTMLObfuscateRoBot                        ║
║  Bot Developer : @error_404_system                     ║
║  Timestamp: ${timestamp}                          ║
║  Signature: ${signature}                 ║
║══════════════════════════════════════════════════════════║
║  ⚠️ WARNING: Removing or modifying this credit header    ║
║  will cause this page to stop working!                   ║
╚══════════════════════════════════════════════════════════╝
-->
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body>
<script>${finalObfuscatedBody}</script>
</body>
</html>`;
}
