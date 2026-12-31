// Both plants sample the same moving patch of wind in island coordinates.
export const meadowWind = `
  vec2 meadowWind(vec2 site, float time) {
    float envelope = .68 + .30*sin(dot(site,vec2(.54,-.31)) - time*.67);
    float wave = sin(dot(site,vec2(1.68,.78)) - time*1.56);
    float flutter = sin(dot(site,vec2(3.45,-2.87)) - time*2.63);
    return envelope * (vec2(1.,.46)*wave + vec2(.24,-.19)*flutter);
  }
`
