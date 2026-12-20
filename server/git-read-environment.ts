/** Local Git reads keep ordinary user/GH auth variables but cannot inherit repository/config redirection. */
export function isolatedGitReadEnvironment():NodeJS.ProcessEnv {
 const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>!key.toUpperCase().startsWith('GIT_')));
 return {...env,GIT_OPTIONAL_LOCKS:'0',GIT_TERMINAL_PROMPT:'0',GIT_NO_LAZY_FETCH:'1'};
}
