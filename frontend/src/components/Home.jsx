import React from "react";
import { Link } from "react-router-dom";
import "../assets/Home.css";

const Home = () => {
  return (
    <div className="home-container">
      <div className="hero-section">
        <h1>Welcome to LeaveAI</h1>
        <p className="tagline">
          Revolutionize Your Workforce Absence Management with AI
        </p>
        
        <div className="description">
          <p>
            Say goodbye to complicated forms and manual processes. LeaveAI brings the power of
            artificial intelligence to leave management, allowing employees to request time off
            using simple, natural language.
          </p>
        </div>

        <div className="cta-buttons">
          <Link to="/login" className="btn-primary">Get Started</Link>
          <Link to="/signup" className="btn-secondary">Sign Up Free</Link>
        </div>
      </div>

      <div className="features-section">
        <h2>Why Choose LeaveAI?</h2>
        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-icon">🤖</div>
            <h3>Natural Language Processing</h3>
            <p>
              Request leave by simply saying "I need leave tomorrow" or "Apply casual leave from Monday."
              Our AI understands your intent and handles the rest.
            </p>
          </div>

          <div className="feature-card">
            <div className="feature-icon">⚡</div>
            <h3>Instant Notifications</h3>
            <p>
              Managers receive real-time alerts for all leave requests with quick approve/reject actions.
              Employees get instant feedback on their requests.
            </p>
          </div>

          <div className="feature-card">
            <div className="feature-icon">📊</div>
            <h3>Smart Analytics</h3>
            <p>
              Track leave balances, usage patterns, and team availability with intuitive dashboards
              and comprehensive analytics.
            </p>
          </div>

          <div className="feature-card">
            <div className="feature-icon">🔒</div>
            <h3>Secure & Reliable</h3>
            <p>
              Enterprise-grade security ensures your data is protected. Built with modern
              technologies for maximum reliability.
            </p>
          </div>
        </div>
      </div>

      <div className="how-it-works">
        <h2>How It Works</h2>
        <div className="steps">
          <div className="step">
            <div className="step-number">1</div>
            <h3>Request Leave</h3>
            <p>Type your leave request in plain English - no forms required!</p>
          </div>
          <div className="step">
            <div className="step-number">2</div>
            <h3>AI Processing</h3>
            <p>Our AI agent converts your request to a structured format automatically.</p>
          </div>
          <div className="step">
            <div className="step-number">3</div>
            <h3>Manager Approval</h3>
            <p>HR/Manager gets notified and can approve/reject with a single click.</p>
          </div>
          <div className="step">
            <div className="step-number">4</div>
            <h3>Instant Updates</h3>
            <p>Get notified immediately about your request status.</p>
          </div>
        </div>
      </div>

      <div className="footer-cta">
        <h2>Ready to Transform Your Leave Management?</h2>
        <Link to="/signup" className="btn-large">Start Using LeaveAI Today</Link>
      </div>
    </div>
  );
};

export default Home;
