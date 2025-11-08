import React, { useState, useEffect } from 'react';
import { useParams, NavLink } from 'react-router-dom';
import { useWebsite } from '../contexts/WebsiteContext';
import parse from 'html-react-parser';
import '../builder.css';
import toast from "react-hot-toast";
import { Helmet } from 'react-helmet';

const TestBuilder = () => {
    const { website_id, test_id } = useParams();
    const { getOriginalUrlForTest } = useWebsite();
    const [originalUrl, setOriginalUrl] = useState('');
    const [domContent, setDomContent] = useState('');
    const [stylesheets, setStylesheets] = useState([]);
    const [scripts, setScripts] = useState([]);
    const [inlineStyles, setInlineStyles] = useState([]);

    useEffect(() => {
        const fetchOriginalUrl = async () => {
            const url = await getOriginalUrlForTest(website_id, test_id);
            setOriginalUrl(url);
        };
        fetchOriginalUrl();
    }, [website_id, test_id, getOriginalUrlForTest]);

    useEffect(() => {
        const fetchOriginalHtml = async () => {
            if (!originalUrl) return;
            try {
                const response = await fetch(originalUrl, {
                    mode: 'no-cors'
                });
                let html = await response.text();
    
                html = replaceAttributes(html);
                html = replaceJsUrls(html);
                html = replaceCssUrls(html);
                const { stylesheets, scripts } = extractLinksAndScripts(html);
                const inlineStyles = extractStyleContent(html);
                const bodyContent = extractBodyContent(html);
                
                setStylesheets(stylesheets);
                setScripts(scripts);
                setInlineStyles(inlineStyles);
                setDomContent(bodyContent);
            } catch (error) {
                console.error('Error fetching HTML content:', error);
                console.log('Error fetching HTML content. Please try again.');
            }
        };
        // Move the side effect to componentDidMount
        fetchOriginalHtml();
    }, [originalUrl]);
    

    const replaceAttributes = (html) => {
        // Replace srcset or data-srcset with srcset containing clickable image URLs
        const replacedHtml = html.replace(/(data-)?srcset="([^"]*)"/g, (match, dataPrefix, srcset) => {
            if (dataPrefix === 'data-' && srcset) {
                const parts = srcset.split(',').map(part => {
                    const trimmedPart = part.trim();
                    return trimmedPart.startsWith('data:') ? trimmedPart : `${originalUrl}${trimmedPart}`;
                });
                return `srcset="${parts.join(',')}"`;
            } else {
                return match.replace(/data:/g, originalUrl);
            }
        });
        
        // Replace data-src with src containing clickable image URL
        const finalHtml = replacedHtml.replace(/data-src="([^"]*)"/g, (match, src) => {
            return `src="${originalUrl}${src}"`;
        });


  
      // Replace src for video sources
        const videoHtml = finalHtml.replace(/<source[^>]*src="([^"]*)"/g, (match, src) => {
            return `<source src="${originalUrl}${src}"`;
        });
    
        // Adjust opacity for Gatsby images
        const adjustedHtml = videoHtml.replace(/<img[^>]*data-gatsby-image-ssr[^>]*>/g, (match) => {
            return match.replace(/style="[^"]*opacity:\s*0[^"]*"/, 'style="opacity: 1;"');
        });
    
        // Add domain to src if it doesn't start with the domain and not a data URI
        const adjustedHtmlWithDomain = adjustedHtml.replace(/<img([^>]*)src="([^"]*)"/g, (match, attributes, src) => {
            return src.startsWith(originalUrl) || src.startsWith('data:') ? match : `<img${attributes}src="${originalUrl}${src}"`;
        });
    
        return adjustedHtmlWithDomain;
    };

    function extractLinksAndScripts(html) {
        const linkRegex = /<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/g;
        const scriptRegex = /<script[^>]+src="([^"]+)"[^>]*><\/script>/g;
        let match;
        const stylesheets = [], scripts = [];

        while ((match = linkRegex.exec(html))) {
            stylesheets.push(match[1]);
        }
        while ((match = scriptRegex.exec(html))) {
            scripts.push(match[1]);
        }

        return { stylesheets, scripts };
    }

    function extractStyleContent(html) {
        const styleRegex = /<style[^>]*>([\s\S]*?)<\/style>/gi;
        let match;
        const styles = [];
    
        while ((match = styleRegex.exec(html))) {
            styles.push(match[1]);
        }
    
        return styles;
    }

    function extractBodyContent(html) {
        const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
        return bodyMatch ? bodyMatch[1] : '';
    }

    const replaceJsUrls = (html) => {
        // Replace URLs in JS with domain
        const replacedJs = html.replace(/<script.*?src="(.*?)".*?>/g, (match, url) => {
            // Check if the URL starts with "data:" or already contains the domain
            if (url.startsWith('data:') || url.includes(originalUrl)) {
                return match; // Return unchanged
            } else {
                return `<script src="${originalUrl}${url}"></script>`;
            }
        });
        return replacedJs;
    };

    const replaceCssUrls = (html) => {
        // Replace URLs in CSS with domain
        const replacedCss = html.replace(/<style.*?>(.*?)<\/style>/gs, (match, css) => {
            // Replace URLs in CSS with domain
            const replacedUrls = css.replace(/url\(([^)]+)\)/g, (match, url) => {
                // Check if the URL starts with "/" or already contains the domain
                if (url.startsWith('/') || url.includes(originalUrl)) {
                    return `url(${originalUrl}${url})`; // Add domain
                } else {
                    return match; // Return unchanged
                }
            });
            return `<style>${replacedUrls}</style>`; // Return replaced CSS
        });
        return replacedCss;
    };

    return (
        <>
            <Helmet>
                {stylesheets.map((href, index) => (
                    <link key={index} rel="stylesheet" href={href} />
                ))}
                {scripts.map((src, index) => (
                    <script key={index} src={src} defer></script>
                ))}
                {inlineStyles.map((css, index) => (
                    <style key={`style-${index}`} type="text/css">{css}</style>
                ))}
            </Helmet>
            <div className='sh-main'>
                {parse(domContent)}
            </div>
            <div className="sh-top">
                <div className='sh-flex'>
                    <div className='sh-flex_left'>
                        <p className='sh-flex_left--url'>Original URL: {originalUrl}</p>
                        <NavLink to={`/websites/${website_id}/test/${test_id}`} className="sh-flex_left--back">
                            <span className="material-symbols-outlined text-[16px] sh-flex_left--back-icon">
                                arrow_back
                            </span>
                            <span className="sh-flex_left--back-text">Back to test</span>
                        </NavLink>
                    </div>
                </div>
            </div>
        </>
    );
};

export default TestBuilder;
