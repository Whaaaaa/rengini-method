export type Testimonial = {
  id: number;
  name: string;
  role: string;
  quote: string;
  program: string;
  real?: boolean; // true = submitted by a real family; false/undefined = placeholder
};

export type VideoTestimonial = {
  id: number;
  name: string;
  role: string;
  program: string;
  youtubeId: string | null; // null = placeholder (video not yet uploaded)
  thumbnailUrl?: string;    // optional custom thumbnail
  caption: string;
  real?: boolean;
  orientation?: "portrait" | "landscape"; // defaults to landscape (16:9)
};

export const ALL_TESTIMONIALS: Testimonial[] = [
  {
    id: 1,
    name: "Chaya",
    role: "Parent",
    program: "Full Program",
    real: true,
    quote:
      "BH we just got back from PTC. Rabbi V says Chaim Yehuda is a different boy — he has gotten confident and calmer in the classroom AND during recess! Thanks again for your part and Thank you Hashem!!!",
  },
  {
    id: 2,
    name: "Blima",
    role: "Parent",
    program: "Full Program",
    real: true,
    quote:
      "My son had challenges with kriah for a number of years and we were unable to find a solution that worked for him. Baruch Hashem, we found Malky and this program! My son became excited and motivated to work each night. The program is structured with a clear start and finish, along with a set amount of time to practice daily. It's seamless, and the results speak for themselves. We are forever grateful!",
  },
  {
    id: 3,
    name: "12th Grade Mesivta Student",
    role: "Student",
    program: "Full Program",
    real: true,
    quote:
      "Mr. Shapiro did wonders for me, I can't thank her enough!! I never knew I'd be able to reach reading with ease.",
  },
  {
    id: 4,
    name: "Parent",
    role: "Parent",
    program: "Code Method",
    real: true,
    quote:
      "This is a fun way and the shortest route to know the sounds of the letters. I can't believe how fast it takes.",
  },
  {
    id: 6,
    name: "Parent",
    role: "Parent",
    program: "Full Program",
    real: true,
    quote:
      "My son is articulating the words clearly from a siddur. He's in ninth grade and I never heard him davening before so clearly. (After three weeks of starting with Mrs. Shapiro's program!)",
  },
  {
    id: 7,
    name: "Shimmy's Mom",
    role: "Parent",
    program: "Full Program",
    real: true,
    quote:
      "Shimmy sat down to read from a Tehilim. When I asked him why, he said \"FOR FUN\"! He was struggling with Kriah, and after 3 months — THIS is what happened. BH",
  },
  {
    id: 8,
    name: "Ora",
    role: "7th Grade Student",
    program: "Full Program",
    real: true,
    quote:
      "Today, after working with Mrs. Shapiro, I can read Chumash AND translate on my own! (After 3 months)",
  },
  {
    id: 9,
    name: "Shuah",
    role: "6th Grade Student",
    program: "Full Program",
    real: true,
    quote:
      "Hebrew reading became so easy for me. I don't put in effort like I used to before doing the program. It became part of me.",
  },

  {
    id: 11,
    name: "Anonymous",
    role: "Thankful Father",
    program: "Full Program",
    real: true,
    quote:
      "We can't thank you enough for all the time and devotion you have given our son you gave him a new skill that will help him tremendously in his life!",
  },
  {
    id: 12,
    name: "Lauren",
    role: "Mother",
    program: "Full Program",
    real: true,
    quote:
      "My son, J. Won the Shorashim B in his class with reading AND translating"  },
  {
    id: 15,
    name: "Leah",
    role: "Homeschool Mom",
    program: "Full Program",
    real: true,
    quote:
      "I was trying to teach my kids Kriah myself and getting nowhere. Working with Malky changed everything. She gave me strategies too so I could reinforce the learning between sessions. My child is reading now!",
  },
  {
    id: 16,
    name: "Parent",
    role: "Parent",
    program: "Full Program",
    real: true,
    quote:
      "My son started the Rengini program in 7th grade, and he was really struggling to read properly and get the Nekudos right. It was incredibly stressful for him, but this program completely turned things around. I absolutely loved working with Malky Shapiro! She is extremely warm, dedicated, and you can tell she truly cares about the child's growth. After finishing, my son's confidence skyrocketed. Now, he's Davening for the Amud with such confidence. I can't recommend Rengini enough!",
  },
];

// Video testimonials — set youtubeId to the 11-char YouTube video ID when ready
export const VIDEO_TESTIMONIALS: VideoTestimonial[] = [
  {
    id: 1,
    name: "Parent",
    role: "Parent",
    program: "Full Program",
    youtubeId: "yvRUETQjfl8",
    orientation: "landscape",
    caption: "\"It's truly worth every dollar. And it simply works... If it works, it's worth everything.\"",
    real: true,
  },
  {
    id: 2,
    name: "Rochel Garfinkel",
    role: "Parent",
    program: "Full Program",
    youtubeId: "RGauq2YJeeE",
    orientation: "portrait",
    caption: "\"I was skeptical and burnt out… but this actually worked.\"",
    real: true,
  },
  {
    id: 6,
    name: "Avi Heyman",
    role: "Proud Father",
    program: "Full Program",
    youtubeId: "tE0AWlZsjlE",
    orientation: "portrait",
    caption: "\"After just three months, I've seen a huge transformation. His confidence has grown and his reading fluency with muscle memory is stronger than ever.\"",
    real: true,
  },
  {
    id: 5,
    name: "Malka Seewald",
    role: "Principal, Legacy Academy",
    program: "In-School Program",
    youtubeId: "tdcien-mPsY",
    orientation: "portrait",
    caption: "\"The confidence in the kids and the excitement to learn. The students feel like: I can keep up, I can do this. It is just incredible.\"",
    real: true,
  },
  {
    id: 7,
    name: "Bella B.",
    role: "7th Grade Student",
    program: "Full Program",
    youtubeId: "FpOUQWvxOf8",
    orientation: "portrait",
    caption: "\"This program has really helped me in class. Before I started I was hunched over trying to concentrate and now I sit up straight and confident.\"",
    real: true,
  },
  {
    id: 8,
    name: "First Grade Boy",
    role: "Student",
    program: "Full Program",
    youtubeId: "xfPGJmdrSA0",
    orientation: "portrait",
    caption: "Look at the tremendous progress this student made in just 3 months with Malky Shapiro.",
    real: true,
  },
  {
    id: 9,
    name: "Aliza",
    role: "Mother of 15 Year Old",
    program: "Full Program",
    youtubeId: "tZWN4ll2WGE",
    orientation: "landscape",
    caption: "\"He had been to 5 reading teachers. I am a reading teacher myself. I was skeptical... My husband came home from shul and said, 'Aliza, he is able to read!'\"",
    real: true,
  },
];
