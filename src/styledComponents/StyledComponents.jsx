import styled from 'styled-components'
import {Link} from 'react-router-dom'
import {motion} from 'framer-motion'


export const AsideSty = styled.div`
    width: 28rem;
    min-width: 28rem;
    background:  #fff;
    border-radius: 1.5rem  0 0 1.5rem;
    padding: 2rem;
    display: flex;
    flex-direction: column;

    @media (max-width: 980px) {
        width: 100%;
        min-width: 0;
        border-radius: 1.5rem 1.5rem 0 0;
    }

`

export const ContentSty = styled.div`
    flex: 1;
    background: #F3E8FF;
    border-radius: 0 1.5rem  1.5rem 0;
    padding: 1rem;
    min-width: 0;

    @media (max-width: 980px) {
        width: 100%;
        border-radius: 0 0 1.5rem 1.5rem;
    }

`

export const MainSty = styled.main`
    display: flex;
    width: 100%;
    min-height: calc(100vh - 4rem);

    @media (max-width: 980px) {
        flex-direction: column;
        min-height: auto;
    }
`

export const LogoDivSty = styled.div`
    display: flex;
    align-items: center;
`

export const Psty = styled.p`
    color: #1aac83;
    font-size: 3rem;
    font-style: normal;
    font-weight: 600;
    line-height: 150%; 
    padding: 2rem;
`

export const DashDivSty = styled(motion.div)`
    margin-top: 5rem;
    display: flex;
    width: 25.2rem;
    height: 6.4rem;
    padding: 1.6rem 2.4rem;
    align-items: center;
    gap: 2.4rem;
    border-radius: 16px;
    background: #5D5FEF;
    box-shadow: 0px 20px 50px 0px rgba(55, 69, 87, 0.10);
    cursor: pointer;
`

export const DashPsty = styled(Link)`
    color: #FFF;
    font-size: 1.8rem;
    font-style: normal;
    font-weight: 600;
    line-height: normal;
    text-decoration: none;   
`

export const NavDivSty = styled(motion.nav)`
    display: flex;
    flex-direction: column;
    gap: 5rem;

    @media (max-width: 980px) {
        gap: 2.4rem;
    }
`

export const HeadDivSty = styled.header`
    display: flex;
    width: 100%;
    min-height: 12rem;
    background: #fff;
    border-radius: 1.5rem;
    padding: 3.5rem 4rem;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 1.5rem;

    @media (max-width: 760px) {
        padding: 2rem 1.5rem;
        justify-content: center;
    }

`

export const HeadPsty = styled.p`
    color: #151D48;
    font-family: Poppins;
    font-size: 3.6rem;
    font-style: normal;
    font-weight: 600;
    line-height: 140%;
    opacity: 0; 
`

export const ContentDivSty = styled.div`
    width: 100%;
    min-width: 0;
    /* height: 100%; */
    background: #F3E8FF;
    border-radius: 1.5rem;
    padding: 3.2rem;

    @media (max-width: 768px) {
        padding: 1.6rem;
    }
`

export const LinkSty = styled(Link)`
    display: flex;
    gap: 2.4rem;
    align-items: center;
    width: 100%;

    color: #737791;
    font-size: 2.8rem;
    font-style: normal;
    font-weight: 400;
    line-height: normal;
    text-decoration: none;

    @media (max-width: 560px) {
        gap: 1.2rem;
    }
`

export const NavP = ({text, onClick, isClicked, noScale}) => {   
    
    return(
        <motion.p  onClick={onClick}
            style={{
                color: isClicked ? '#1aac83' : '#737791',
                fontSize: isClicked ? '20px' : '16px',
                fontWeight: isClicked ? 900 : 400,
                borderLeft: isClicked ? 'solid 4px #1aac83' : 'none',
                paddingLeft: isClicked ? '1rem' : 0
            }}         
            whileHover={noScale ? undefined : {scale: 1.3, originX: 0}}
            transition={{type: 'spring', stifness: 300}}
            >{text}
        </motion.p>
    )
}

export const WastBtnCont = styled.div`
    display: flex;    
    justify-content: center;
    align-items: center;
    margin-top: 3rem;
    gap: 2rem;
    flex-wrap: wrap;
`

export const WastBtn1 = styled(motion.div)`
    display: flex;
    width: 20rem;
    height: 6.5rem;
    padding: 8px;
    justify-content: center;
    align-items: center;
    border-radius: 8px;
    background: #FFE2E5;
    border: 1px solid #FA5A7D;
    color: #FA5A7D;
    font-size: 1.6rem;
    font-weight: 900;
    cursor: pointer;
    text-align: center;
`

export const WastBtn2 = styled(motion.div)`
    display: flex;
    width: 20rem;
    height: 6.5rem;
    padding: 8px;
    justify-content: center;
    align-items: center;
    border-radius: 8px;
    background: #FFF4DE;
    border: 1px solid #FF947A;
    color: #FF947A;
    font-size: 1.6rem;
    font-weight: 900;
    cursor: pointer;
    text-align: center;    
`

export const WastBtn3 = styled(motion.div)`
    display: flex;
    width: 20rem;
    height: 6.5rem;
    padding: 8px;
    justify-content: center;
    align-items: center;
    border-radius: 8px;
    background: #DCFCE7;
    border: 1px solid #3CD856;
    color: #3CD856;
    font-size: 1.6rem;
    font-weight: 900;
    cursor: pointer;
    text-align: center;
`

export const WastBtn4 = styled(motion.div)`
    display: flex;
    width: 20rem;
    height: 6.5rem;
    padding: 8px;
    justify-content: center;
    align-items: center;
    border-radius: 8px;
    background: #F3E8FF;
    border: 1px solid #BF83FF;
    color: #BF83FF;
    font-size: 1.6rem;
    font-weight: 900;
    cursor: pointer;
    text-align: center;
`

export const NavCont = styled.div`
    display: flex;    
    flex-direction: column;
    gap: 10rem;

    @media (max-width: 980px) {
        gap: 2.2rem;
        display: ${({ $isOpen }) => ($isOpen ? 'flex' : 'none')};
    }
`

export const CopyRight = styled.p`
    margin: 3rem;
    font-size: 1.6rem;
    font-weight: 600;    
    color: #5D5FEF;    
    cursor: pointer;
`







