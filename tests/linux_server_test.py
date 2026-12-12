"""Tests for the Ubuntu server. Run: python3 tests/linux_server_test.py"""
import http.client
import os
import socket
import subprocess
import sys
import time
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SERVER = os.path.join(ROOT, "tools", "linux", "obs_bible_server.py")


class ServerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", 0))
            cls.port = probe.getsockname()[1]
        cls.process = subprocess.Popen([sys.executable, SERVER, "--port", str(cls.port)],
                                       stdout=subprocess.DEVNULL)
        for _ in range(100):
            if subprocess.call([sys.executable, SERVER, "--check", "--port", str(cls.port)]) == 0:
                return
            time.sleep(0.05)
        cls.process.kill()
        raise RuntimeError("test server did not start")

    @classmethod
    def tearDownClass(cls):
        cls.process.terminate()
        cls.process.wait()

    def get(self, path):
        connection = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        connection.request("GET", path)
        response = connection.getresponse()
        body = response.read()
        connection.close()
        return response, body

    def test_serves_every_plugin_page_and_accented_names(self):
        for path in ("/obs-bible-plugin-dock/index.html", "/obs-bible-plugin-browser/index.html",
                     "/obs-bible-search/index.html", "/obs-bible-search/overlay.html",
                     "/obs-bible-plugin-dock/bibles/Nueva%20Versi%C3%B3n%20Internacional.js"):
            self.assertEqual(self.get(path)[0].status, 200, path)

    def test_root_redirects_to_dock(self):
        response, _ = self.get("/")
        self.assertEqual(response.status, 302)
        self.assertEqual(response.getheader("Location"), "/obs-bible-plugin-dock/index.html")

    def test_nothing_outside_the_plugin_folders_is_served(self):
        for path in ("/README.md", "/.git/config", "/obs-bible-search/../README.md",
                     "/obs-bible-search/%2e%2e/README.md", "/obs-bible-search/..%2F.git/config",
                     "/healthz/extra", "/missing"):
            self.assertEqual(self.get(path)[0].status, 404, path)

    def test_invalid_port_fails_clearly(self):
        result = subprocess.run([sys.executable, SERVER, "--port", "70000"], capture_output=True, text=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("between 1 and 65535", result.stderr)


if __name__ == "__main__":
    unittest.main()
