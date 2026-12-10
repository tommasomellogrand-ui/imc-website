CREATE TABLE milk_atlas_fiere (slug VARCHAR(125) PRIMARY KEY,nome VARCHAR(255) NOT NULL,sito VARCHAR(1024),settore VARCHAR(500)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE milk_atlas_fiere_edizioni (id VARCHAR(40) PRIMARY KEY,fiera VARCHAR(125) NOT NULL,citta VARCHAR(100),paese CHAR(2),dal DATE,al DATE,collezione VARCHAR(500),fonte VARCHAR(1024),catalogo VARCHAR(1024),FOREIGN KEY(fiera) REFERENCES milk_atlas_fiere(slug)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE milk_atlas_fiere_brand (edizione_id VARCHAR(40) NOT NULL,brand_id CHAR(10) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,nome_catalogo VARCHAR(255),espositore TEXT,padiglione VARCHAR(100),stand VARCHAR(100),fonte VARCHAR(1024),verificato_il DATE,PRIMARY KEY(edizione_id,brand_id),FOREIGN KEY(edizione_id) REFERENCES milk_atlas_fiere_edizioni(id),FOREIGN KEY(brand_id) REFERENCES milk_atlas_brand(brand_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
