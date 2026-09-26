require('dotenv').config();
const mongoose = require('mongoose');
const Job = require('./models/Job');

const jobs = [
  {
    title: 'Full Stack Developer', company: 'TechNova',
    location: 'Pune', type: 'Full Time', salary: '₹7-10 LPA',
    skills: ['React', 'Node.js', 'MongoDB'],
    description: 'Build end-to-end web features using the MERN stack.'
  },
  {
    title: 'MERN Stack Developer', company: 'CloudWorks',
    location: 'Bangalore', type: 'Full Time', salary: '₹6-9 LPA',
    skills: ['React', 'Express', 'MongoDB'],
    description: 'Develop scalable cloud applications with MERN technologies.'
  },
  {
    title: 'React Developer', company: 'InnovateLabs',
    location: 'Remote', type: 'Remote', salary: '₹5-8 LPA',
    skills: ['React', 'JavaScript', 'Tailwind'],
    description: 'Create pixel-perfect, responsive UIs using React.'
  },
  {
    title: 'Frontend Engineer', company: 'StartupHub',
    location: 'Ahmedabad', type: 'Full Time', salary: '₹5-7 LPA',
    skills: ['React', 'CSS', 'JavaScript'],
    description: 'Own the frontend of a fast-moving product startup.'
  },
  {
    title: 'Backend Developer', company: 'DataSystems',
    location: 'Mumbai', type: 'Full Time', salary: '₹8-12 LPA',
    skills: ['Node.js', 'Express', 'PostgreSQL'],
    description: 'Design and maintain RESTful APIs for high-traffic services.'
  },
  {
    title: 'UI/UX Engineer', company: 'PixelCraft',
    location: 'Remote', type: 'Remote', salary: '₹4-7 LPA',
    skills: ['Figma', 'React', 'CSS'],
    description: 'Translate designs into responsive, accessible UI components.'
  },
  {
    title: 'DevOps Engineer', company: 'ScaleOps',
    location: 'Hyderabad', type: 'Full Time', salary: '₹10-15 LPA',
    skills: ['Docker', 'Kubernetes', 'AWS'],
    description: 'Manage CI/CD pipelines and cloud infrastructure at scale.'
  },
  {
    title: 'Mobile Developer', company: 'AppFactory',
    location: 'Pune', type: 'Full Time', salary: '₹6-10 LPA',
    skills: ['React Native', 'JavaScript', 'Firebase'],
    description: 'Build cross-platform mobile apps for iOS and Android.'
  },
  {
    title: 'Software Engineer', company: 'BuildCo',
    location: 'Chennai', type: 'Full Time', salary: '₹7-11 LPA',
    skills: ['Java', 'Spring Boot', 'MySQL'],
    description: 'Engineer robust backend services with Spring Boot and Java.'
  },
  {
    title: 'Data Engineer', company: 'InsightHub',
    location: 'Bangalore', type: 'Full Time', salary: '₹9-14 LPA',
    skills: ['Python', 'Spark', 'SQL'],
    description: 'Build and maintain data pipelines powering analytics dashboards.'
  },
];

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  await Job.deleteMany({});
  await Job.insertMany(jobs);
  console.log(`Seeded ${jobs.length} jobs.`);
  await mongoose.disconnect();
}

seed().catch(err => { console.error(err); process.exit(1); });
