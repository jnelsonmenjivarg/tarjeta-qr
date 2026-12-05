// lib/i18n.tsx
import React, { createContext, useContext, useEffect, useState } from 'react'
import { Lang } from './types'

export const TRANSLATIONS = {
  es: {
    brandTagline: 'Tarjetas Digitales QR Gratis',
    nav: {
      home: 'Inicio',
      cards: 'Tarjetas',
      create: 'Crear Tarjeta Gratis',
      blog: 'Blog SEO',
      contact: 'Contacto',
      auth: 'Acceso / Registro',
      admin: 'Control MySQL',
    },
    seo: {
      homeTitle: 'ConectaQR | Crea y Regala tu Tarjeta de Presentación Digital QR Gratis',
      homeDesc:
        'Plataforma gratuita en Español e Inglés para crear, personalizar y descargar tarjetas de presentación digitales con código QR en PNG y vCard.',
      createTitle: 'Crear Tarjeta Digital Gratis (ES/EN) | ConectaQR',
      createDesc:
        'Diseña gratis tu tarjeta de presentación digital bilingüe con Sanity CMS, código QR dinámico y descarga instantánea en PNG y vCard.',
      cardsTitle: 'Directorio de Tarjetas Digitales QR | ConectaQR',
      cardsDesc: 'Explora, visualiza y descarga tarjetas de presentación digitales creadas con Sanity y ConectaQR.',
      blogTitle: 'Blog de Networking, SEO y Códigos QR | ConectaQR',
      blogDesc: 'Guías prácticas sobre tarjetas digitales ecológicas, códigos QR, marca personal y vCard.',
      contactTitle: 'Contacto y Soporte | ConectaQR',
      contactDesc: '¿Tienes dudas sobre tu tarjeta digital gratuita o tu cuenta? Escríbenos en ConectaQR.',
      authTitle: 'Acceso y Registro de Usuarios | ConectaQR',
      authDesc: 'Inicia sesión o regístrate en ConectaQR conectado a MySQL.',
      adminTitle: 'Panel de Control MySQL (Usuarios e IPs) | ConectaQR',
      adminDesc: 'Auditoría de altas, bajas lógicas e historial de accesos IP en tarjetas_qr.',
    },
    home: {
      badge: '100% Gratis • Bilingüe Español & English • Sanity + React + MySQL',
      heroTitle: 'Crea y regala tarjetas de presentación digitales con QR en 2 idiomas',
      heroSubtitle:
        'Moderniza tu networking profesional. Diseña tu tarjeta en Español e Inglés con respaldo de Sanity CMS, genera tu código QR al instante y descárgala en PNG o vCard sin costo.',
      ctaCreate: 'Crear mi tarjeta gratis',
      ctaExplore: 'Ver tarjetas creadas',
      featuresTitle: 'Todo lo que incluye tu tarjeta digital gratuita',
      features: [
        {
          title: 'Bilingüe (ES / EN)',
          desc: 'Cambia el idioma de la plataforma y de cada tarjeta al instante para conectar local e internacionalmente.',
        },
        {
          title: 'Lógica en Sanity CMS',
          desc: 'Estructura flexible de perfiles, fotografías, redes sociales y plantillas gestionada con Sanity.',
        },
        {
          title: 'QR + PNG + vCard (.vcf)',
          desc: 'Descarga tu tarjeta en imagen PNG de alta calidad o guarda el contacto directo en cualquier teléfono.',
        },
        {
          title: 'Control de Usuarios MySQL',
          desc: 'Registro, inicio de sesión, bajas lógicas y auditoría de IPs conectada a la base de datos tarjetas_qr.',
        },
      ],
      featuredTitle: 'Tarjeta destacada en vivo desde Sanity',
      shareTitle: 'Comparte ConectaQR en redes sociales',
    },
    card: {
      downloadPng: 'Descargar PNG',
      downloadVcf: 'Guardar vCard (.vcf)',
      copyLink: 'Copiar enlace',
      copied: '¡Enlace copiado!',
      scanQr: 'Escanea para abrir tarjeta',
      cardLangLabel: 'Idioma de la tarjeta:',
      loading: 'Cargando tarjetas desde Sanity CMS...',
      empty: 'No se encontraron tarjetas disponibles.',
      viewCard: 'Abrir tarjeta completa',
      sourceSanity: 'Sanity CMS',
      sourceMysql: 'MySQL Local',
      freeBadge: 'GRATIS',
    },
    create: {
      title: 'Creador de Tarjeta de Presentación Digital (Gratis)',
      subtitle:
        'Completa tus datos en Español e Inglés. La vista previa se actualiza en tiempo real y puedes guardarla en Sanity / MySQL o descargarla al instante.',
      sectionEs: 'Información en Español',
      sectionEn: 'Información en Inglés (English)',
      sectionContact: 'Contacto, Diseño y Redes',
      fields: {
        nombre: 'Nombre completo *',
        nombreEn: 'Full name (English)',
        profesion: 'Profesión o cargo (Español) *',
        profesionEn: 'Profession or title (English)',
        empresa: 'Empresa / Institución',
        biografia: 'Biografía breve (Español)',
        biografiaEn: 'Short biography (English)',
        correo: 'Correo electrónico',
        telefono: 'Teléfono / WhatsApp',
        sitioWeb: 'Sitio web o portafolio',
        ubicacion: 'Ciudad / País',
        fotoUrl: 'Foto de perfil (subir imagen o pegar URL)',
        uploadPhoto: 'Subir foto desde tu equipo',
        urlQr: 'URL personalizada para el QR (opcional; si queda vacío apunta a tu tarjeta)',
        plantilla: 'Estilo de plantilla',
        colorAcento: 'Color de acento',
        socialLabel: 'Redes sociales',
        addSocial: '+ Agregar red social',
        platformPlaceholder: 'Ej: LinkedIn, GitHub, Instagram',
        urlPlaceholder: 'https://...',
      },
      templates: {
        moderna: 'Moderna Gradiente',
        corporativa: 'Corporativa Clara',
        oscura: 'Ejecutiva Oscura',
      },
      submitBtn: 'Guardar y Generar Tarjeta Gratis',
      saving: 'Guardando tarjeta...',
      savedMsg: '¡Tarjeta creada con éxito! Ya puedes compartir su enlace, escanear el QR o descargarla.',
      openSaved: 'Ver página de mi tarjeta',
      previewTitle: 'Vista Previa en Tiempo Real',
      previewHint: 'Cambia el idioma ES/EN de la tarjeta o descarga el PNG directamente sin esperar.',
    },
    directory: {
      title: 'Directorio de Tarjetas Digitales',
      subtitle: 'Tarjetas gratuitas publicadas en Sanity CMS y base de datos local.',
      searchPlaceholder: 'Buscar por nombre, profesión o empresa...',
      createNew: '+ Crear nueva tarjeta',
    },
    blog: {
      title: 'Blog sobre Networking Digital, QR y SEO',
      subtitle: 'Recursos gratuitos para potenciar tu marca personal y entender la arquitectura ConectaQR.',
      readMore: 'Leer artículo completo',
      backToBlog: 'Volver al blog',
      minutes: 'min de lectura',
      keywordLabel: 'Palabra clave SEO:',
    },
    contact: {
      title: 'Contacto y Soporte ConectaQR',
      subtitle: '¿Necesitas ayuda para personalizar tu tarjeta bilingüe o integrar tu dominio? Escríbenos.',
      name: 'Nombre completo',
      email: 'Correo electrónico',
      subject: 'Asunto',
      message: 'Mensaje',
      send: 'Enviar mensaje',
      sending: 'Enviando...',
      success: '¡Mensaje enviado correctamente y registrado en MySQL! Te responderemos pronto.',
    },
    auth: {
      title: 'Acceso y Registro de Usuarios (MySQL)',
      subtitle: 'Conectado directamente a las tablas wp_control_usuarios y wp_historial_logins de tarjetas_qr.',
      loginTab: 'Iniciar Sesión',
      registerTab: 'Registrarse Gratis',
      username: 'Usuario',
      email: 'Correo electrónico',
      password: 'Contraseña',
      loginBtn: 'Entrar y registrar IP',
      registerBtn: 'Crear cuenta en MySQL',
      loggedAs: 'Sesión activa como',
      logout: 'Cerrar sesión',
      forgotLink: '¿Olvidaste tu contraseña? Recupérala con tu correo',
      forgotTab: 'Recuperar clave',
    },
    admin: {
      title: 'Panel de Control de Usuarios e IPs (MySQL)',
      subtitle: 'Equivalente en React del plugin control-tarjetas.php conectado a tarjetas_qr.',
      usersTitle: 'Usuarios Registrados (Altas y Bajas Lógicas)',
      loginsTitle: 'Historial de Accesos e IPs',
      refresh: 'Actualizar datos',
      toggleDeactivate: 'Dar de baja',
      toggleActivate: 'Reactivar',
      noData: 'No hay registros disponibles o MySQL no está conectado.',
    },
    footer: {
      rights: 'ConectaQR — Proyecto de Gestión de Contenidos Web (React + Sanity + MySQL). Servicio gratuito de tarjetas digitales bilingües.',
      builtWith: 'Construido con Next.js, Sanity CMS y MySQL.',
    },
  },
  en: {
    brandTagline: 'Free QR Digital Business Cards',
    nav: {
      home: 'Home',
      cards: 'Cards',
      create: 'Create Free Card',
      blog: 'SEO Blog',
      contact: 'Contact',
      auth: 'Login / Sign Up',
      admin: 'MySQL Admin',
    },
    seo: {
      homeTitle: 'ConectaQR | Create & Share Your Free Bilingual QR Business Card',
      homeDesc:
        'Free English & Spanish platform to design, customize, and download digital QR business cards as PNG and vCard.',
      createTitle: 'Create Free Digital Card (EN/ES) | ConectaQR',
      createDesc:
        'Build your bilingual digital business card for free with Sanity CMS, dynamic QR codes, and instant PNG/vCard downloads.',
      cardsTitle: 'Digital QR Business Cards Directory | ConectaQR',
      cardsDesc: 'Explore, preview, and download digital business cards powered by Sanity and ConectaQR.',
      blogTitle: 'Networking, SEO & QR Blog | ConectaQR',
      blogDesc: 'Practical guides on eco-friendly digital business cards, QR codes, personal branding, and vCards.',
      contactTitle: 'Contact & Support | ConectaQR',
      contactDesc: 'Have questions about your free digital business card or account? Contact ConectaQR.',
      authTitle: 'User Login & Sign Up | ConectaQR',
      authDesc: 'Sign in or create an account in ConectaQR connected to MySQL.',
      adminTitle: 'MySQL Control Panel (Users & IPs) | ConectaQR',
      adminDesc: 'Audit user registrations, logical deactivations, and IP login history in tarjetas_qr.',
    },
    home: {
      badge: '100% Free • Bilingual English & Español • Sanity + React + MySQL',
      heroTitle: 'Create and gift digital QR business cards in 2 languages',
      heroSubtitle:
        'Upgrade your professional networking. Build your bilingual card in English and Spanish powered by Sanity CMS, generate a live QR code, and export PNG or vCard for free.',
      ctaCreate: 'Create my free card',
      ctaExplore: 'Browse live cards',
      featuresTitle: 'Everything included in your free digital card',
      features: [
        {
          title: 'Bilingual (EN / ES)',
          desc: 'Switch both the site and each card between English and Spanish instantly to connect globally.',
        },
        {
          title: 'Sanity CMS Logic',
          desc: 'Structured schemas for profiles, photos, social links, and card templates managed in Sanity.',
        },
        {
          title: 'QR + PNG + vCard (.vcf)',
          desc: 'Export your card as a crisp PNG image or save the contact directly into any smartphone.',
        },
        {
          title: 'MySQL User Control',
          desc: 'Registration, login, logical deactivation, and IP access logging integrated with tarjetas_qr.',
        },
      ],
      featuredTitle: 'Live featured card from Sanity',
      shareTitle: 'Share ConectaQR on social media',
    },
    card: {
      downloadPng: 'Download PNG',
      downloadVcf: 'Save vCard (.vcf)',
      copyLink: 'Copy link',
      copied: 'Link copied!',
      scanQr: 'Scan to open card',
      cardLangLabel: 'Card language:',
      loading: 'Loading cards from Sanity CMS...',
      empty: 'No cards found.',
      viewCard: 'Open full card',
      sourceSanity: 'Sanity CMS',
      sourceMysql: 'Local MySQL',
      freeBadge: 'FREE',
    },
    create: {
      title: 'Free Digital Business Card Creator',
      subtitle:
        'Fill in your details in English and Spanish. Preview updates live as you type and save to Sanity / MySQL or download immediately.',
      sectionEs: 'Spanish Details (Español)',
      sectionEn: 'English Details',
      sectionContact: 'Contact, Style & Social Links',
      fields: {
        nombre: 'Full name *',
        nombreEn: 'Full name (English)',
        profesion: 'Profession / title (Spanish) *',
        profesionEn: 'Profession or title (English)',
        empresa: 'Company / Organization',
        biografia: 'Short biography (Spanish)',
        biografiaEn: 'Short biography (English)',
        correo: 'Email address',
        telefono: 'Phone / WhatsApp',
        sitioWeb: 'Website or portfolio',
        ubicacion: 'City / Country',
        fotoUrl: 'Profile photo (upload image or paste URL)',
        uploadPhoto: 'Upload photo from device',
        urlQr: 'Custom QR URL (optional; defaults to your card URL)',
        plantilla: 'Card template',
        colorAcento: 'Accent color',
        socialLabel: 'Social networks',
        addSocial: '+ Add social link',
        platformPlaceholder: 'e.g. LinkedIn, GitHub, Instagram',
        urlPlaceholder: 'https://...',
      },
      templates: {
        moderna: 'Modern Gradient',
        corporativa: 'Clean Corporate',
        oscura: 'Dark Executive',
      },
      submitBtn: 'Save & Generate Free Card',
      saving: 'Saving card...',
      savedMsg: 'Card created successfully! Share its link, scan the QR, or download PNG/vCard.',
      openSaved: 'Open my card page',
      previewTitle: 'Live Real-Time Preview',
      previewHint: 'Toggle the card language EN/ES or download the PNG directly anytime.',
    },
    directory: {
      title: 'Digital Business Cards Directory',
      subtitle: 'Free cards published via Sanity CMS and local MySQL database.',
      searchPlaceholder: 'Search by name, profession, or company...',
      createNew: '+ Create new card',
    },
    blog: {
      title: 'Digital Networking, QR & SEO Blog',
      subtitle: 'Free resources to grow your personal brand and explore the ConectaQR architecture.',
      readMore: 'Read full article',
      backToBlog: 'Back to blog',
      minutes: 'min read',
      keywordLabel: 'SEO Focus Keyword:',
    },
    contact: {
      title: 'Contact & Support ConectaQR',
      subtitle: 'Need help customizing your bilingual card or setting up your domain? Send us a message.',
      name: 'Full name',
      email: 'Email address',
      subject: 'Subject',
      message: 'Message',
      send: 'Send message',
      sending: 'Sending...',
      success: 'Message sent and logged in MySQL! We will reply shortly.',
    },
    auth: {
      title: 'User Login & Sign Up (MySQL)',
      subtitle: 'Connected directly to wp_control_usuarios and wp_historial_logins in tarjetas_qr.',
      loginTab: 'Sign In',
      registerTab: 'Free Sign Up',
      username: 'Username',
      email: 'Email address',
      password: 'Password',
      loginBtn: 'Sign in & log IP',
      registerBtn: 'Create MySQL account',
      loggedAs: 'Signed in as',
      logout: 'Sign out',
      forgotLink: 'Forgot your password? Recover via email',
      forgotTab: 'Reset password',
    },
    admin: {
      title: 'MySQL Users & IP Audit Panel',
      subtitle: 'React equivalent of the control-tarjetas.php plugin connected to tarjetas_qr.',
      usersTitle: 'Registered Users (Active & Deactivated)',
      loginsTitle: 'Login & IP History',
      refresh: 'Refresh data',
      toggleDeactivate: 'Deactivate',
      toggleActivate: 'Reactivate',
      noData: 'No records found or MySQL is offline.',
    },
    footer: {
      rights: 'ConectaQR — Web Content Management Project (React + Sanity + MySQL). Free bilingual digital business cards.',
      builtWith: 'Built with Next.js, Sanity CMS & MySQL.',
    },
  },
} as const

interface LanguageContextValue {
  lang: Lang
  setLang: (lang: Lang) => void
  t: (typeof TRANSLATIONS)['es']
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'es',
  setLang: () => {},
  t: TRANSLATIONS.es,
})

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('es')

  useEffect(() => {
    try {
      const saved = localStorage.getItem('conectaqr_lang')
      if (saved === 'en' || saved === 'es') {
        setLangState(saved)
      }
    } catch {
      // ignore storage errors
    }
  }, [])

  const setLang = (next: Lang) => {
    setLangState(next)
    try {
      localStorage.setItem('conectaqr_lang', next)
    } catch {
      // ignore storage errors
    }
  }

  return (
    <LanguageContext.Provider value={{ lang, setLang, t: TRANSLATIONS[lang] as (typeof TRANSLATIONS)['es'] }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  return useContext(LanguageContext)
}
