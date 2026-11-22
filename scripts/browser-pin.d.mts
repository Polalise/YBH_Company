export const BROWSER_PIN_NOTICES:readonly string[];
export function browserPinSourceSupported(source:string,registrySource:string):boolean;
export function declaredChromeCandidate(browser:string,environment?:NodeJS.ProcessEnv):string;
export function browserPinChildEnvironment(parent:NodeJS.ProcessEnv,globalRoot:string,sessionRoot:string):NodeJS.ProcessEnv;
export function browserPinConfig(browser:string):{browser:{browserName:string;isolated:boolean;launchOptions:{headless:boolean;executablePath:string;args:string[];ignoreDefaultArgs:never[]};contextOptions:{serviceWorkers:string}};timeouts:{navigation:number;action:number}};
export type BrowserPinOptions={cli:string;browser:string;environment?:NodeJS.ProcessEnv;execute?:boolean;expectedPin?:string;root?:string;signal?:AbortSignal};
export type BrowserPinPlan={cli:string;browser:string;pinSha256:string;evidence:Record<string,unknown>};
export function inspectBrowserPin(options:BrowserPinOptions):Promise<BrowserPinPlan>;
