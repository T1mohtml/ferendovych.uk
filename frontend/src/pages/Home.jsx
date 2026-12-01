import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import profileImage from "../assets/me.jpeg";
import NameForm from "../components/NameForm";

function SkidBanner() {
  const [showShame, setShowShame] = useState(false);
  const [caseId, setCaseId] = useState("");
  const [isMercyVisible, setIsMercyVisible] = useState(false);

  useEffect(() => {
    const check = () => {
      if (document.cookie.includes('visitor_type=skid')) {
        setShowShame(true);
        document.body.style.overflow = 'hidden';
        const year = new Date().getFullYear();
        const randomHex = Math.floor(Math.random() * 0xffffffff).toString(16).toUpperCase();
        setCaseId(`CF-${year}-${randomHex}`);
        
        // Anti-close warning
        window.onbeforeunload = () => "CRIMINAL INVESTIGATION IN PROGRESS: CLOSING THIS WINDOW WILL BE LOGGED AS OBSTRUCTION OF JUSTICE.";
        
        // Mercy Timer: Show redemption button after 15 seconds
        setTimeout(() => {
          setIsMercyVisible(true);
        }, 15000);
      }
    };
    check();
    const interval = setInterval(check, 2000);
    return () => clearInterval(interval);
  }, []);

  const clearCookie = () => {
    document.cookie = "visitor_type=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
    document.body.style.overflow = 'unset';
    window.onbeforeunload = null;
    setShowShame(false);
    window.location.reload(); 
  };

  if (!showShame) return null;

  return (
    <div style={{
      position: 'fixed', inset: 0, backgroundColor: '#000', color: '#fff',
      zIndex: 2147483647, display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', fontFamily: '"Times New Roman", serif',
      textAlign: 'center', padding: '40px'
    }}>
      <button 
        onClick={clearCookie}
        style={{
          position: 'absolute', top: '10px', right: '10px',
          background: 'transparent', border: 'none', color: '#0a0a0a', 
          cursor: 'pointer', fontSize: '12px', zIndex: 10
        }}
      >
        [BYPASS_INTERNAL_404]
      </button>

      <img 
        src="https://upload.wikimedia.org/wikipedia/commons/thumb/d/da/Seal_of_the_Federal_Bureau_of_Investigation.svg/2048px-Seal_of_the_Federal_Bureau_of_Investigation.svg.png" 
        alt="FBI SEAL"
        style={{ width: '220px', marginBottom: '20px' }}
      />

      <h1 style={{ 
        backgroundColor: '#002654', color: '#fff', width: '100vw', padding: '15px 0',
        fontSize: 'clamp(1.5rem, 5vw, 2.5rem)', borderTop: '5px solid #fff',
        borderBottom: '5px solid #fff', marginBottom: '30px', fontWeight: 'bold',
        textTransform: 'uppercase', letterSpacing: '2px'
      }}>
        Federal Bureau of Investigation
      </h1>

      <div style={{ maxWidth: '900px', width: '100%' }}>
        <h2 style={{ color: '#ff0000', fontSize: '1.8rem', marginBottom: '20px' }}>
          ACCESS RESTRICTED: CRIMINAL INVESTIGATION
        </h2>
        
        <p style={{ textAlign: 'justify', fontSize: '1.1rem', marginBottom: '25px', color: '#ccc' }}>
          This device has been flagged for unauthorized use of automated fuzzing tools (<b>FFuF / Go-http-client</b>) against protected infrastructure. 
          Under the CFAA, unauthorized access is a federal crime. Your IP and activity have been recorded.
        </p>

        <div style={{ 
          backgroundColor: '#111', border: '1px solid #444', padding: '20px', 
          fontFamily: 'monospace', textAlign: 'left'
        }}>
          <p style={{ margin: '0 0 8px 0', color: '#00ff00' }}>[+] INTERCEPT_STATUS: DATA_PACKET_CAPTURED</p>
          <p style={{ margin: '0 0 8px 0', color: '#fff' }}>[+] CASE_ID: <span style={{ color: '#ffff00' }}>{caseId}</span></p>
          <p style={{ margin: '0 0 8px 0', color: '#fff' }}>[+] CLEARANCE: <span style={{ color: '#ff0000' }}>DIRECTOR_LEVEL_ONLY</span></p>
          <p style={{ margin: '0', color: '#00ff00' }}>[+] UPLOADING_TO_QUANTICO... 88%</p>
        </div>

        {/* Mercy Section: Appears after 15s */}
        {isMercyVisible ? (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            style={{ marginTop: '30px', padding: '20px', border: '1px dashed #00ff00', borderRadius: '8px' }}
          >
            <p style={{ color: '#00ff00', marginBottom: '15px', fontWeight: 'bold' }}>
              [SYSTEM MESSAGE]: This was a simulated security deterrent.
            </p>
            <p style={{ fontSize: '0.9rem', color: '#aaa', marginBottom: '20px' }}>
              Scanning personal websites is bad practice. Please be more respectful of web boundaries.
            </p>
            <button 
              onClick={clearCookie}
              style={{
                padding: '10px 25px', backgroundColor: '#00ff00', color: '#000',
                border: 'none', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer'
              }}
            >
              I understand, let me back in
            </button>
          </motion.div>
        ) : (
          <p style={{ marginTop: '30px', fontWeight: 'bold', fontSize: '1.2rem' }}>
            DO NOT CLOSE THIS WINDOW.
          </p>
        )}
        
        <p style={{ marginTop: '40px', fontSize: '0.8rem', opacity: 0.5, fontStyle: 'italic' }}>
          "Trying to look like a hacker? You're not in the movies, kid. You're in a browser cookie."
        </p>
      </div>

      <motion.div 
        animate={{ opacity: [0, 0.3, 0] }}
        transition={{ duration: 1.5, repeat: Infinity }}
        style={{
          position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
          background: 'radial-gradient(circle, rgba(255,0,0,0.2) 0%, rgba(0,0,255,0.2) 100%)',
          pointerEvents: 'none'
        }}
      />
    </div>
  );
}

export default function Home({ arcadeLinkEnabled = false }) {
  const skillLinks = {
    React: 'https://react.dev/',
    JavaScript: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript',
    CSS: 'https://developer.mozilla.org/en-US/docs/Web/CSS',
  };

  // Remove scroll disable - page is now scrollable

  // Set dynamic page title and force scroll to top
  useEffect(() => {
    document.title = "Home - My Page";
    // Force scroll to absolute top of page
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, []);

  return (
    <>
      <SkidBanner />
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ 
          duration: 1.2, 
          ease: [0.6, -0.05, 0.01, 0.99]
        }}
        style={styles.heroSection}
      >
        <div style={styles.textWrapper}>
          <motion.h1 
            style={styles.heading}
            initial={{ opacity: 0, y: 30, scale: 1 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ 
              duration: 0.8, 
              delay: 0.3,
              ease: "easeOut"
            }}
            whileHover={{ 
              scale: 1.05,
              transition: { duration: 0.15 }
            }}
          >
            Hey! I'm Timo 👋
          </motion.h1>
          <motion.p 
            style={styles.text}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ 
              duration: 0.6, 
              delay: 0.6,
              ease: "easeOut"
            }}
          >
            Welcome to my personal website.
          </motion.p>

          <motion.button
            style={styles.guestbookButton}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{
              duration: 0.5,
              delay: 0.8,
              ease: "easeOut"
            }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              const guestbookSection = document.getElementById('guestbook');
              if (guestbookSection) {
                guestbookSection.scrollIntoView({ behavior: 'smooth' });
              }
            }}
          >
            Sign My GuestBook 📖
          </motion.button>

          {arcadeLinkEnabled && (
            <motion.a
              href="/arcade"
              style={{ ...styles.guestbookButton, marginTop: '0.5rem', textDecoration: 'none' }}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.9, ease: 'easeOut' }}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              Visit the Arcade 🎮
            </motion.a>
          )}
          
          {/* Scroll Down Indicator */}
          <motion.div
            style={styles.scrollIndicator}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ 
              duration: 0.8, 
              delay: 1.0,
              ease: "easeOut"
            }}
            onClick={() => {
              const aboutSection = document.querySelector('[data-section="about"]');
              if (aboutSection) {
                aboutSection.scrollIntoView({ behavior: 'smooth' });
              }
            }}
          >
            <motion.div
              animate={{ y: [0, 10, 0] }}
              transition={{
                duration: 2,
                repeat: Infinity,
                ease: "easeInOut"
              }}
              style={styles.scrollArrow}
            >
              ⬇️
            </motion.div>
            <p style={styles.scrollText}>Scroll to learn more</p>
          </motion.div>
          
          {/* Floating animation elements */}
          <motion.div
            style={styles.floatingElement1}
            animate={{
              y: [-10, 10, -10],
              rotate: [0, 5, -5, 0],
            }}
            transition={{
              duration: 4,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          />
          <motion.div
            style={styles.floatingElement2}
            animate={{
              y: [10, -10, 10],
              rotate: [0, -3, 3, 0],
            }}
            transition={{
              duration: 5,
              repeat: Infinity,
              ease: "easeInOut",
              delay: 1
            }}
          />
          <motion.div
            style={styles.floatingElement3}
            animate={{
              y: [-8, 12, -8],
              x: [-5, 8, -5],
            }}
            transition={{
              duration: 7,
              repeat: Infinity,
              ease: "easeInOut",
              delay: 2.5
            }}
          />
        </div>
      </motion.div>

      <motion.section
        data-section="about"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 1 }}
        style={styles.aboutSection}
      >
        <div style={styles.aboutContainer}>
          {/* Image Section */}
          <motion.div
            style={styles.imageContainer}
            initial={{ x: -50, opacity: 0 }}
            whileInView={{ x: 0, opacity: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.8, delay: 0.2 }}
          >
            <motion.div
              style={styles.imageWrapper}
              whileHover={{ 
                scale: 1.05,
                rotate: 2,
                transition: { duration: 0.2 }
              }}
              whileTap={{ scale: 0.98 }}
            >
              <motion.img
                src={profileImage}
                alt="Timo - Web Developer"
                style={styles.profileImage}
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.4 }}
              />
              
              {/* Decorative elements around the image */}
              <motion.div
                style={styles.imageDecor1}
                animate={{
                  rotate: [0, 360],
                }}
                transition={{
                  duration: 20,
                  repeat: Infinity,
                  ease: "linear"
                }}
              />
              <motion.div
                style={styles.imageDecor2}
                animate={{
                  rotate: [360, 0],
                }}
                transition={{
                  duration: 15,
                  repeat: Infinity,
                  ease: "linear"
                }}
              />
            </motion.div>
          </motion.div>

          {/* Text Content */}
          <motion.div 
            style={styles.aboutContent}
            initial={{ x: 50, opacity: 0 }}
            whileInView={{ x: 0, opacity: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.8, delay: 0.4 }}
          >
            <motion.h2 
              style={styles.aboutHeading}
              initial={{ scale: 0.8, opacity: 0 }}
              whileInView={{ scale: 1, opacity: 1 }}
              viewport={{ once: true }}
              transition={{ 
                duration: 0.6, 
                delay: 0.6,
                ease: "easeOut" 
              }}
              whileHover={{ 
                scale: 1.05,
                color: "#646cff", // Use the same accent color as skill badges
                transition: { duration: 0.2 }
              }}
            >
              About Me
            </motion.h2>
          
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.6 }}
          >
            <motion.p 
              style={styles.aboutText}
              initial={{ x: -30, opacity: 0 }}
              whileInView={{ x: 0, opacity: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.7 }}
              whileHover={{ 
                x: 10,
                transition: { duration: 0.15 }
              }}
            >
              Hi! I'm Timo, a web developer based in Denmark.
              I specialize in building modern, responsive websites even for my friends. I'm 11 years old and love coding.
            </motion.p>
            <motion.p 
              style={styles.aboutText}
              initial={{ x: 30, opacity: 0 }}
              whileInView={{ x: 0, opacity: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.9 }}
              whileHover={{ 
                x: -10,
                transition: { duration: 0.15 }
              }}
            >
              When I'm not coding, I'm probably climbing, biking, or hanging out with friends or family.
              but you can find me at <a href="https://github.com/T1mohtml" target="_blank">github</a> and via <a href="mailto:timongogoyt@ferendovych.uk">timongogoyt@ferendovych.uk</a>.
            </motion.p>
          </motion.div>

          {/* Animated skill badges */}
          <motion.div 
            style={styles.skillsContainer}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 1.1 }}
          >
            {['React', 'JavaScript', 'CSS'].map((skill, index) => (
              <motion.a
                key={skill}
                href={skillLinks[skill]}
                target="_blank"
                rel="noopener noreferrer"
                style={styles.skillBadge}
                initial={{ opacity: 0, scale: 0 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ 
                  duration: 0.4, 
                  delay: 1.3 + index * 0.1,
                  type: "spring",
                  stiffness: 200
                }}
                whileHover={{ 
                  scale: 1.1,
                  y: -5,
                  boxShadow: "0 10px 20px rgba(0,0,0,0.1)",
                  transition: { duration: 0.15 }
                }}
                whileTap={{ scale: 0.95 }}
              >
                {skill}
              </motion.a>
            ))}
            </motion.div>
          </motion.div>
        </div>
      </motion.section>

      <section id="guestbook" style={{ padding: '4rem 2rem', textAlign: 'center' }}>
        <NameForm />
      </section>
    </>
  );
}

const styles = {
  heroSection: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    height: "100vh",
    width: "100%",
    textAlign: "center",
    padding: "80px 0 0 0",
    margin: "0",
    position: "relative",
    overflow: "hidden",
    boxSizing: "border-box",
    backgroundImage: "radial-gradient(circle at 1px 1px, rgba(124,58,237,0.12) 1px, transparent 0)",
    backgroundSize: "44px 44px",
  },
  textWrapper: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },
  guestbookButton: {
    padding: "0.85rem 2.4rem",
    background: "linear-gradient(135deg, #7c3aed 0%, #4f46e5 60%, #6366f1 100%)",
    color: "white",
    borderRadius: "50px",
    fontSize: "1.05rem",
    fontWeight: "700",
    border: "1px solid rgba(255,255,255,0.15)",
    cursor: "pointer",
    marginTop: "2rem",
    marginBottom: "1rem",
    boxShadow: "0 8px 32px rgba(124, 58, 237, 0.55), 0 2px 8px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.18)",
    zIndex: 10,
    letterSpacing: "0.02em",
  },
  heading: {
    fontSize: "clamp(3rem, 10vw, 6rem)",
    margin: "0 0 0.75rem 0",
    fontWeight: 900,
    letterSpacing: "-0.03em",
    lineHeight: 1.05,
    background: "linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 35%, #a78bfa 65%, #c4b5fd 100%)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
    backgroundClip: "text",
  },
  text: {
    fontSize: "clamp(1rem, 2.5vw, 1.2rem)",
    margin: "0",
    opacity: 0.6,
    letterSpacing: "0.01em",
    maxWidth: "480px",
  },
  aboutSection: {
    minHeight: "100vh",
    width: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "4rem 2rem",
    margin: "0",
    backgroundColor: "inherit", // Inherit the body's background color
    boxSizing: "border-box",
    overflow: "hidden",
  },
  aboutContainer: {
    maxWidth: "1200px",
    display: "flex",
    alignItems: "center",
    gap: "4rem",
    flexWrap: "wrap",
    "@media (max-width: 768px)": {
      flexDirection: "column",
      textAlign: "center",
      gap: "2rem",
    },
  },
  aboutHeading: {
    fontSize: "clamp(1.8rem, 5vw, 2.5rem)",
    marginBottom: "2rem",
    fontWeight: 800,
    letterSpacing: "-0.02em",
    background: "linear-gradient(135deg, #c4b5fd 0%, #818cf8 60%, #a5f3fc 100%)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
    backgroundClip: "text",
  },
  aboutText: {
    fontSize: "clamp(1rem, 2.5vw, 1.2rem)",
    lineHeight: "1.6",
    marginBottom: "1.5rem",
    color: "inherit", // Inherit the body's text color
    opacity: 0.8, // Slightly dimmed for secondary text effect
    textAlign: "left",
  },
  floatingElement1: {
    position: "absolute",
    top: "15%",
    left: "5%",
    width: "420px",
    height: "420px",
    borderRadius: "50%",
    background: "radial-gradient(circle, rgba(124,58,237,0.22) 0%, rgba(79,70,229,0.1) 55%, transparent 100%)",
    filter: "blur(48px)",
    zIndex: 0,
    pointerEvents: "none",
  },
  floatingElement2: {
    position: "absolute",
    bottom: "10%",
    right: "5%",
    width: "380px",
    height: "380px",
    borderRadius: "50%",
    background: "radial-gradient(circle, rgba(165,243,252,0.14) 0%, rgba(99,102,241,0.1) 55%, transparent 100%)",
    filter: "blur(48px)",
    zIndex: 0,
    pointerEvents: "none",
  },
  floatingElement3: {
    position: "absolute",
    top: "35%",
    right: "20%",
    width: "280px",
    height: "280px",
    borderRadius: "50%",
    background: "radial-gradient(circle, rgba(236,72,153,0.1) 0%, rgba(124,58,237,0.07) 55%, transparent 100%)",
    filter: "blur(40px)",
    zIndex: 0,
    pointerEvents: "none",
  },
  skillsContainer: {
    display: "flex",
    flexWrap: "wrap",
    gap: "1rem",
    justifyContent: "center",
    marginTop: "2rem",
  },
  skillBadge: {
    padding: "0.5rem 1.1rem",
    background: "linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)",
    color: "white",
    borderRadius: "25px",
    fontSize: "0.88rem",
    fontWeight: "600",
    cursor: "pointer",
    display: "inline-block",
    boxShadow: "0 4px 16px rgba(124, 58, 237, 0.4)",
    border: "none",
  },
  imageContainer: {
    flex: "0 0 auto",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    minWidth: "250px",
  },
  aboutContent: {
    flex: "1 1 auto",
    textAlign: "left",
    minWidth: "300px",
  },
  imageWrapper: {
    position: "relative",
    display: "inline-block",
    cursor: "pointer",
    padding: "4px",
    borderRadius: "50%",
    background: "linear-gradient(135deg, #7c3aed, #818cf8, #38bdf8, #a78bfa, #7c3aed)",
    backgroundSize: "300% 300%",
  },
  profileImage: {
    width: "clamp(180px, 20vw, 250px)",
    height: "clamp(180px, 20vw, 250px)",
    borderRadius: "50%",
    objectFit: "cover",
    border: "none",
    display: "block",
    boxShadow: "0 24px 60px rgba(124, 58, 237, 0.4)",
    position: "relative",
    zIndex: 2,
  },
  imageDecor1: {
    position: "absolute",
    top: "-24px",
    right: "-18px",
    width: "72px",
    height: "72px",
    borderRadius: "50%",
    background: "linear-gradient(135deg, #c084fc, #818cf8)",
    opacity: 0.55,
    zIndex: 1,
    boxShadow: "0 4px 20px rgba(192,132,252,0.5)",
  },
  imageDecor2: {
    position: "absolute",
    bottom: "-16px",
    left: "-22px",
    width: "50px",
    height: "50px",
    borderRadius: "14px",
    background: "linear-gradient(135deg, #38bdf8, #818cf8)",
    opacity: 0.6,
    zIndex: 1,
    boxShadow: "0 4px 16px rgba(56,189,248,0.45)",
  },
  scrollIndicator: {
    position: "relative",
    marginTop: "2rem",
    textAlign: "center",
    cursor: "pointer",
    zIndex: 3,
  },
  scrollArrow: {
    fontSize: "2rem",
    marginBottom: "0.5rem",
    display: "block",
  },
  scrollText: {
    fontSize: "0.9rem",
    opacity: 0.7,
    margin: "0",
    color: "inherit",
  },
};