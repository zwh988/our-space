import type { MovieMeta } from '../lib/types'

// A small offline catalogue used only in demo mode (no Supabase / TMDB configured).
// Summaries are short descriptions written for this demo. No poster images: the app draws
// its own illustrated placeholder posters for these.
const m = (
  tmdbId: number,
  title: string,
  releaseYear: number,
  genres: string[],
  runtime: number,
  overview: string,
  tagline: string | null = null,
): MovieMeta => ({
  tmdbId,
  title,
  releaseYear,
  releaseDate: `${releaseYear}-06-01`,
  genres,
  runtime,
  overview,
  tagline,
  posterPath: null,
  backdropPath: null,
  originalLanguage: 'en',
  tmdbRating: null,
})

export const DEMO_CATALOGUE: MovieMeta[] = [
  m(129, 'Spirited Away', 2001, ['Animation', 'Family', 'Fantasy'], 125, 'A girl wanders into a world of spirits and must work in a bathhouse to free her parents.'),
  m(194, 'Amélie', 2001, ['Comedy', 'Romance'], 122, 'A shy Parisian waitress decides to quietly improve the lives of the people around her.'),
  m(496243, 'Parasite', 2019, ['Comedy', 'Thriller', 'Drama'], 133, 'A struggling family gradually works its way into the household of a wealthy one.'),
  m(545611, 'Everything Everywhere All at Once', 2022, ['Action', 'Adventure', 'Science Fiction'], 139, 'A laundromat owner is pulled into a multiverse-spanning adventure during a tax audit.'),
  m(120467, 'The Grand Budapest Hotel', 2014, ['Comedy', 'Drama'], 99, 'A legendary concierge and his lobby boy get caught up in the theft of a priceless painting.'),
  m(313369, 'La La Land', 2016, ['Comedy', 'Drama', 'Romance', 'Music'], 128, 'A jazz pianist and an aspiring actress fall in love while chasing their dreams in Los Angeles.'),
  m(438631, 'Dune', 2021, ['Science Fiction', 'Adventure'], 155, 'A young noble is sent to a desert planet that holds the most valuable resource in the galaxy.'),
  m(150540, 'Inside Out', 2015, ['Animation', 'Family', 'Comedy'], 95, "The emotions inside an eleven-year-old's head guide her through a big move."),
  m(27205, 'Inception', 2010, ['Action', 'Science Fiction', 'Adventure'], 148, 'A thief who steals secrets through dreams is asked to plant an idea instead.'),
  m(4935, "Howl's Moving Castle", 2004, ['Fantasy', 'Animation', 'Adventure'], 119, 'A young hatmaker cursed with old age finds refuge in a wizard\'s walking castle.'),
  m(76341, 'Mad Max: Fury Road', 2015, ['Action', 'Adventure', 'Science Fiction'], 120, 'A drifter and a rebel commander flee a tyrant across a post-apocalyptic desert.'),
  m(37165, 'The Truman Show', 1998, ['Comedy', 'Drama'], 103, 'An insurance salesman slowly discovers his whole life is a television show.'),
  m(372058, 'Your Name.', 2016, ['Romance', 'Animation', 'Drama'], 106, 'Two teenagers who have never met begin waking up in each other\'s bodies.'),
  m(1124, 'The Prestige', 2006, ['Drama', 'Mystery', 'Science Fiction'], 130, 'Two rival stage magicians become obsessed with outdoing each other.'),
  m(508442, 'Soul', 2020, ['Animation', 'Family', 'Comedy', 'Fantasy'], 101, 'A music teacher gets a chance to rediscover what makes life worth living.'),
  m(466272, 'Once Upon a Time… in Hollywood', 2019, ['Comedy', 'Drama'], 162, 'A fading TV actor and his stunt double navigate a changing film industry in 1969.'),
  m(11216, 'Cinema Paradiso', 1988, ['Drama', 'Romance'], 124, 'A film director remembers growing up in the projection booth of his village cinema.'),
  m(13, 'Forrest Gump', 1994, ['Comedy', 'Drama', 'Romance'], 142, 'A kind-hearted man finds himself present at many defining moments of his era.'),
  m(530915, '1917', 2019, ['War', 'Drama', 'Action'], 119, 'Two young soldiers must cross enemy territory to deliver a message that could save lives.'),
  m(14160, 'Up', 2009, ['Animation', 'Comedy', 'Family', 'Adventure'], 96, 'An elderly widower ties balloons to his house and flies off with an unexpected stowaway.'),
  m(242582, 'Nightcrawler', 2014, ['Crime', 'Drama', 'Thriller'], 117, 'An ambitious loner sells increasingly disturbing crime footage to a news station.'),
  m(244786, 'Whiplash', 2014, ['Drama', 'Music'], 107, 'A young drummer is pushed to his limits by a ruthless music instructor.'),
  m(1018, 'Mulholland Drive', 2001, ['Thriller', 'Drama', 'Mystery'], 147, 'An aspiring actress and an amnesiac woman search for answers in Los Angeles.'),
  m(4348, 'Pride & Prejudice', 2005, ['Drama', 'Romance'], 129, 'A spirited young woman and a proud gentleman misjudge each other in Regency England.'),
]
