DROP DATABASE IF EXISTS rti_system;
CREATE DATABASE rti_system;
USE rti_system;

CREATE TABLE APPLICANT (
    applicant_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    pass varchar(20) unique,
    address VARCHAR(255),
    email VARCHAR(100) UNIQUE NOT NULL,
    phone VARCHAR(15)
);

CREATE TABLE AUTHORITY (
    authority_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    department VARCHAR(100) NOT NULL
);

CREATE TABLE RTI_APPLICATION (
    rti_id INT AUTO_INCREMENT PRIMARY KEY,
    applicant_id INT NOT NULL,
    authority_id INT NOT NULL,
    subject VARCHAR(255) NOT NULL,
    filed_date DATE NOT NULL,
    due_date DATE,
    status ENUM('Pending','Responded','Escalated') DEFAULT 'Pending',
    FOREIGN KEY (applicant_id) REFERENCES APPLICANT(applicant_id) ON DELETE CASCADE,
    FOREIGN KEY (authority_id) REFERENCES AUTHORITY(authority_id) ON DELETE CASCADE,
    INDEX idx_due_date (due_date),
    INDEX idx_status (status)
);

CREATE TABLE RTI_RESPONSE (
    response_id INT AUTO_INCREMENT PRIMARY KEY,
    rti_id INT UNIQUE,
    response_date DATE NOT NULL,
    reply TEXT,
    FOREIGN KEY (rti_id) REFERENCES RTI_APPLICATION(rti_id) ON DELETE CASCADE
);

CREATE TABLE ESCALATION (
    escalation_id INT AUTO_INCREMENT PRIMARY KEY,
    rti_id INT,
    escalation_level INT DEFAULT 1,
    escalated_to VARCHAR(100),
    escalation_date DATE,
    reason VARCHAR(255),
    UNIQUE (rti_id, escalation_level),
    FOREIGN KEY (rti_id) REFERENCES RTI_APPLICATION(rti_id) ON DELETE CASCADE
);

CREATE TABLE NOTIFICATION (
    notification_id INT AUTO_INCREMENT PRIMARY KEY,
    rti_id INT,
    recipient_type ENUM('Applicant','Authority'),
    recipient_id INT,
    message TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    is_read BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (rti_id) REFERENCES RTI_APPLICATION(rti_id) ON DELETE CASCADE
);

DELIMITER $$
CREATE TRIGGER trg_set_due_date
BEFORE INSERT ON RTI_APPLICATION
FOR EACH ROW
BEGIN
    SET NEW.due_date = DATE_ADD(NEW.filed_date, INTERVAL 30 DAY);
END $$
DELIMITER ;

DELIMITER $$
CREATE TRIGGER trg_response_cleanup
AFTER INSERT ON RTI_RESPONSE
FOR EACH ROW
BEGIN
    UPDATE RTI_APPLICATION
    SET status = 'Responded'
    WHERE rti_id = NEW.rti_id;

    DELETE FROM ESCALATION WHERE rti_id = NEW.rti_id;

    INSERT INTO NOTIFICATION (rti_id, recipient_type, recipient_id, message)
    SELECT 
        r.rti_id,
        'Applicant',
        r.applicant_id,
        CONCAT('Your RTI ID ', r.rti_id, ' has been resolved.')
    FROM RTI_APPLICATION r
    WHERE r.rti_id = NEW.rti_id;
END $$
DELIMITER ;

DELIMITER $$
CREATE PROCEDURE run_escalation()
BEGIN
    INSERT INTO ESCALATION (rti_id, escalation_level, escalated_to, escalation_date, reason)
    SELECT 
        r.rti_id,
        COALESCE(MAX(e.escalation_level),0) + 1,
        CONCAT('Level ', COALESCE(MAX(e.escalation_level),0) + 1),
        CURDATE(),
        'Deadline exceeded'
    FROM RTI_APPLICATION r
    LEFT JOIN ESCALATION e ON r.rti_id = e.rti_id
    WHERE 
        r.status != 'Responded'
        AND CURDATE() > r.due_date
    GROUP BY r.rti_id;

    UPDATE RTI_APPLICATION
    SET status = 'Escalated'
    WHERE status != 'Responded'
    AND CURDATE() > due_date;

    INSERT INTO NOTIFICATION (rti_id, recipient_type, recipient_id, message)
    SELECT 
        r.rti_id,
        'Authority',
        r.authority_id,
        CONCAT('RTI ID ', r.rti_id, ' has been escalated.')
    FROM RTI_APPLICATION r
    WHERE r.status = 'Escalated';

    UPDATE RTI_APPLICATION
    SET due_date = DATE_ADD(due_date, INTERVAL 7 DAY)
    WHERE status = 'Escalated';
END $$
DELIMITER ;

SET GLOBAL event_scheduler = ON;

DELIMITER $$
CREATE EVENT ev_auto_escalation
ON SCHEDULE EVERY 1 DAY
DO
BEGIN
    CALL run_escalation();
END $$
DELIMITER ;

INSERT INTO APPLICANT (name, address, email, phone) VALUES
('Rahul Sharma', 'Delhi', 'rahul@gmail.com', '9999999991'),
('Anjali Verma', 'Mumbai', 'anjali@gmail.com', '9999999992'),
('Karan Mehta', 'Chandigarh', 'karan@gmail.com', '9999999993');

INSERT INTO AUTHORITY (name, department) VALUES
('Income Tax Office', 'Finance'),
('Municipal Corporation', 'Urban Development'),
('Electricity Board', 'Energy');

INSERT INTO RTI_APPLICATION (applicant_id, authority_id, subject, filed_date)
VALUES (1,1,'Tax refund', CURDATE());

INSERT INTO RTI_APPLICATION (applicant_id, authority_id, subject, filed_date)
VALUES (2,2,'Road repair', DATE_SUB(CURDATE(), INTERVAL 40 DAY));

INSERT INTO RTI_APPLICATION (applicant_id, authority_id, subject, filed_date)
VALUES (3,3,'Power cuts', DATE_SUB(CURDATE(), INTERVAL 60 DAY));
