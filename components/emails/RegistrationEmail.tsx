import * as React from 'react';
import { Body, Button, Container, Head, Heading, Hr, Html, Link, Preview, Section, Text } from '@react-email/components';

interface RegistrationEmailProps {
  loginId: string;
  loginPass: string;
  websiteUrl: string;
  signInUrl?: string;
  role: string;
  name: string;
}

export function RegistrationEmail({ loginId, loginPass, websiteUrl, signInUrl, role, name }: RegistrationEmailProps) {
  const loginUrl = new URL('/login', websiteUrl).href;
  const supportUrl = new URL('/support', websiteUrl).href;

  return (
    <Html lang="en">
      <Head />
      <Preview>Your Bal Pradarshani account is ready.</Preview>
      <Body style={body}>
        <Container style={container}>
          <Section style={header}>
            <Text style={wordmark}>Bal Pradarshani</Text>
            <Text style={headerCaption}>Volunteer &amp; ID portal</Text>
          </Section>
          <Section style={card}>
            <Heading as="h1" style={title}>Your account is ready.</Heading>
            <Text style={paragraph}>Hello {name},</Text>
            <Text style={paragraph}>Your {role} account is ready for Bal Pradarshani. Sign in to open your workspace.</Text>

            <Button href={signInUrl ?? loginUrl} style={button}>
              {signInUrl ? 'Sign in with a one-time link' : 'Sign in to the portal'}
            </Button>
            {signInUrl && (
              <Text style={caption}>Confirm your sign-in on the portal. If the link expires, use the ID and password below.</Text>
            )}

            <Section style={credentials}>
              <Text style={label}>Login ID</Text>
              <Text style={credential}>{loginId}</Text>
              <Hr style={divider} />
              <Text style={label}>Temporary password</Text>
              <Text style={credential}>{loginPass}</Text>
            </Section>
            {signInUrl && <Link href={loginUrl} style={textLink}>Sign in with your ID and password</Link>}

            <Hr style={footerDivider} />
            <Text style={caption}>If you weren’t expecting this email or need help accessing the portal, <Link href={supportUrl} style={textLink}>contact the organizing team</Link>.</Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export default RegistrationEmail;

const body = {
  backgroundColor: '#f8f5ee',
  color: '#182c3b',
  fontFamily: 'Arial, Helvetica, sans-serif',
  margin: '0',
  padding: '24px 12px',
};

const container = { maxWidth: '560px', margin: '0 auto' };
const header = { backgroundColor: '#1c3342', color: '#fffcf7', padding: '20px 24px' };
const wordmark = { fontFamily: 'Georgia, Times New Roman, serif', fontSize: '25px', lineHeight: '31px', margin: '0' };
const headerCaption = { color: '#efba88', fontSize: '13px', lineHeight: '20px', margin: '4px 0 0' };
const card = { backgroundColor: '#fffcf7', border: '1px solid #d6d3c9', padding: '24px' };
const title = { fontFamily: 'Georgia, Times New Roman, serif', fontWeight: 400, fontSize: '32px', lineHeight: '38px', margin: '0 0 20px' };
const paragraph = { fontSize: '16px', lineHeight: '24px', margin: '0 0 14px' };
const button = {
  backgroundColor: '#a34b21',
  color: '#ffffff',
  borderRadius: '4px',
  fontSize: '15px',
  fontWeight: 700,
  lineHeight: '22px',
  padding: '13px 18px',
};
const caption = { color: '#58636a', fontSize: '14px', lineHeight: '21px', margin: '12px 0 0' };
const credentials = { backgroundColor: '#efebe2', border: '1px solid #d6d3c9', margin: '22px 0 14px', padding: '16px' };
const label = { color: '#58636a', fontSize: '13px', lineHeight: '19px', margin: '0 0 3px' };
const credential = { color: '#182c3b', fontFamily: 'Consolas, Courier New, monospace', fontSize: '15px', lineHeight: '22px', margin: '0', wordBreak: 'break-word' as const };
const divider = { borderColor: '#d6d3c9', margin: '12px 0' };
const footerDivider = { ...divider, margin: '20px 0 0' };
const textLink = { color: '#873c19', fontSize: '14px', textDecoration: 'underline' };
