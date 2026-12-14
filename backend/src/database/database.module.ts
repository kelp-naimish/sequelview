import {Global,Module} from '@nestjs/common';
import {Pool} from 'pg';

export const APP_DB_POOL = 'APP_DB_POOL';
export const NETFLIX_DB_POOL = 'NETFLIX_DB_POOL';
export const ECOMMERCE_DB_POOL = 'ECOMMERCE_DB_POOL';
export const STUDENT_DB_POOL = 'STUDENT_DB_POOL';
export const ZOMATO_DB_POOL = 'ZOMATO_DB_POOL';

@Global()
@Module({
    providers : [
        {
        provide: APP_DB_POOL,
        useFactory: () => {
            return new Pool({
            // Use DATABASE_URL (e.g., for Railway/production) or individual credentials
            connectionString: process.env.APP_DB_POOL,
            // Or specify individual fields for local setups:
            host: 'localhost',
            port: 5432,
            user: 'postgres',
            password: 'postgres',
            database: 'sequel_view',
            max: 20, 
            idleTimeoutMillis: 30000
            });
        },
        },
        {
            provide: NETFLIX_DB_POOL,
            useFactory: () => {
                return new Pool({
                    connectionString: process.env.NETFLIX_DB_POOL,
                    host: 'localhost',
                    port: 5432,
                    user: 'postgres',
                    password: 'postgres',
                    database: 'netflix',
                    max: 20,
                    idleTimeoutMillis: 30000
                });
            }
        },
        {
            provide: ECOMMERCE_DB_POOL,
            useFactory: () => {
                return new Pool({
                    connectionString: process.env.ECOMMERCE_DB_POOL,
                    host: 'localhost',
                    port: 5432,
                    user: 'postgres',
                    password: 'postgres',
                    database: 'ecommerce',
                    max: 20,
                    idleTimeoutMillis: 30000
                });
            }
        },
        {
            provide: STUDENT_DB_POOL,
            useFactory: () => {
                return new Pool({
                    connectionString: process.env.STUDENT_DB_POOL,
                    host: 'localhost',
                    port: 5432,
                    user: 'postgres',
                    password: 'postgres',
                    database: 'student_performance',
                    max: 20,
                    idleTimeoutMillis: 30000
                });
            }
        },
        {
            provide: ZOMATO_DB_POOL,
            useFactory: ()=>{
                return new Pool({
                    connectionString: process.env.ZOMATO_DB_POOL,
                    host: 'localhost',
                    port: 5432,
                    user: 'postgres',
                    password: 'postgres',
                    database: 'zomato',
                    max: 20,
                    idleTimeoutMillis: 30000
                });
            }
        }
    ],
    exports: [APP_DB_POOL,NETFLIX_DB_POOL,ECOMMERCE_DB_POOL,STUDENT_DB_POOL,ZOMATO_DB_POOL]
})
export class DatabaseModule{}