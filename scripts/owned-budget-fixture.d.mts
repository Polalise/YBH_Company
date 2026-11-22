export function budgetFixturePaths(stateRoot:string,id:string):{base:string;repository:string;checkout:string;stateRoot:string};
export function budgetFixtureChildEnvironment(parent:NodeJS.ProcessEnv,checkout?:string):NodeJS.ProcessEnv;
export function budgetGitEnvironment(config:string):NodeJS.ProcessEnv;
export function verifyBudgetFixtureCheckout(input:{stateRoot:string;id:string;checkout:string;mode:string;capture:boolean}):Promise<{base:string;repository:string;checkout:string;stateRoot:string}>;
export function createBudgetFixtureCheckout(input:{stateRoot:string;id:string;signal?:AbortSignal;execute?:any}):Promise<{checkout:string;mode:string;evidence:any}>;
