"""Scheduler to run spark_graphs.py periodically using APScheduler.

By default runs every hour. Configure interval with environment variable
SPARK_SCHEDULE_MINUTES (integer minutes).

Run this as a background process from the project root:
    python scripts/spark_scheduler.py
"""
import logging
import os
import sys
from pathlib import Path

from apscheduler.schedulers.blocking import BlockingScheduler

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from spark_graphs import main as run_spark_graphs

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

INTERVAL_MINUTES = int(os.environ.get('SPARK_SCHEDULE_MINUTES', '60'))
OUTDIR = os.environ.get(
    'SPARK_OUTPUT_DIR', str(PROJECT_ROOT / 'static' / 'images' / 'spark')
)

scheduler = BlockingScheduler()


@scheduler.scheduled_job('interval', minutes=INTERVAL_MINUTES)
def scheduled_job():
    try:
        logger.info('Running scheduled spark_graphs job')
        run_spark_graphs(outdir=OUTDIR)
        logger.info('spark_graphs job completed')
    except Exception as e:
        logger.exception('Error running spark_graphs: %s', e)


if __name__ == '__main__':
    logger.info('Starting Spark graphs scheduler (interval: %s minutes)', INTERVAL_MINUTES)
    try:
        scheduler.start()
    except (KeyboardInterrupt, SystemExit):
        logger.info('Scheduler stopped')