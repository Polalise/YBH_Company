export const allSpecies=['cat','dog','bear','rabbit','fox','red-panda','deer','sheep','penguin','wolf','tiger','hamster','pig','hedgehog','otter','raccoon-dog'] as const;
export type Species=typeof allSpecies[number];
export const appearanceNames:Record<Species,string>={cat:'고양이',dog:'강아지',bear:'곰',rabbit:'토끼',fox:'여우','red-panda':'레서판다',deer:'사슴',sheep:'양',penguin:'펭귄',wolf:'늑대',tiger:'호랑이',hamster:'햄스터',pig:'돼지',hedgehog:'고슴도치',otter:'수달','raccoon-dog':'너구리'};
